import { globSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { optionList } from './options.js';

export const UNDETECTED = new Set(['Survived', 'NoCoverage']);
const MAX_SNIPPET = 80;
const MAX_TESTS = 3;
const MAX_WEAK_TESTS = 20;

export function snippet(source, { start, end }) {
  const lines = source.split('\n').slice(start.line - 1, end.line);
  const text =
    lines.length === 1 ?
      lines[0].slice(start.column - 1, end.column - 1)
    : [lines[0].slice(start.column - 1), ...lines.slice(1, -1), lines.at(-1).slice(0, end.column - 1)].join(' ');
  const flat = text.replace(/\s+/g, ' ').trim();

  return flat.length > MAX_SNIPPET ? `${flat.slice(0, MAX_SNIPPET - 1)}…` : flat;
}

// The report keeps no test positions, and a test name is its describe chain and title joined by spaces.
// The longest tail of the name found quoted in the spec source is the `it` title; an `it.each` title is not
// in the source verbatim, and that test gets no line.
function findTitle(source, name) {
  const starts = [0, ...[...name.matchAll(/ /g)].map(({ index }) => index + 1)];

  for (const start of starts) {
    const title = name.slice(start);
    const index = ["'", '"', '`'].map((quote) => source.indexOf(`${quote}${title}${quote}`)).find((found) => found !== -1);

    if (index !== undefined) return { title, index };
  }

  return undefined;
}

export function locateTest(source, name) {
  const found = findTitle(source, name);

  if (!found) return {};

  const before = source.slice(0, found.index).split('\n');

  return { line: before.length, column: before.at(-1).length + 2 };
}

/** The `it` title without its describe chain, or the whole name when the spec does not hold it verbatim. */
export const testTitle = (source, name) => findTitle(source, name)?.title ?? name;

function reportTests(report) {
  const tests = new Map();

  for (const [file, { source = '', tests: fileTests }] of Object.entries(report.testFiles ?? {})) {
    fileTests.forEach(({ id, name }) => tests.set(id, { file, name, ...locateTest(source, name) }));
  }

  return tests;
}

// Test ids restart in every report, so they are resolved report by report before the files are merged;
// the newest report wins for a file that several hold: shards and ad-hoc runs share reports/mutation.
export function mergeReports(reports) {
  const files = {};

  for (const report of reports) {
    const tests = reportTests(report);

    const resolveTests = (ids) => ids.map((id) => tests.get(id) ?? { name: id });

    for (const [file, { source, mutants }] of Object.entries(report.files)) {
      files[file] = {
        source,
        disableBail: report.config?.disableBail === true,
        mutants: mutants.map(({ coveredBy = [], killedBy = [], ...mutant }) => ({
          ...mutant,
          coveredTests: resolveTests(coveredBy),
          killedTests: resolveTests(killedBy),
        })),
      };
    }
  }

  return files;
}

export function collectSurvivors(files) {
  return Object.entries(files)
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([file, { source, mutants }]) =>
      mutants
        .filter(({ status }) => UNDETECTED.has(status))
        .sort((a, b) => a.location.start.line - b.location.start.line || a.location.start.column - b.location.start.column)
        .map(({ status, mutatorName, replacement, location, coveredTests }) => ({
          file,
          line: location.start.line,
          column: location.start.column,
          status,
          mutator: mutatorName,
          original: snippet(source, location),
          replacement: replacement.replace(/\s+/g, ' ').trim(),
          coveredBy: coveredTests,
        })),
    );
}

// Tests of the spec that no minimal set of its tests needs to kill what the spec kills: the sole killers
// first, then greedily the test that kills the most still-alive mutants. Only a run without bail lists every
// killer; after a bailed run each mutant names its first killer only, and every other test would look redundant.
export function redundantTests(files, specFile, isInScope = () => true) {
  const kills = new Map();

  for (const [file, { disableBail, mutants }] of Object.entries(files)) {
    if (!isInScope(file)) continue;

    for (const mutant of mutants) {
      const covering = mutant.coveredTests.filter((test) => test.file === specFile);

      if (covering.length === 0) continue;
      if (!disableBail) return [];

      covering.forEach(({ name }) => kills.set(name, kills.get(name) ?? new Set()));
      const killers = mutant.killedTests.filter((test) => test.file === specFile);

      if (mutant.status === 'Killed' && killers.length > 0) {
        killers.forEach(({ name }) => kills.get(name)?.add(mutant));
      }
    }
  }

  const alive = new Set([...kills.values()].flatMap((killed) => [...killed]));
  const needed = new Set();
  const take = (name) => {
    needed.add(name);
    kills.get(name)?.forEach((mutant) => alive.delete(mutant));
  };

  for (const mutant of alive) {
    const killers = [...kills].filter(([, killed]) => killed.has(mutant));
    if (killers.length === 1) take(killers[0][0]);
  }

  while (alive.size > 0) {
    const [best] = [...kills]
      .filter(([name]) => !needed.has(name))
      .map(([name, killed]) => [name, [...killed].filter((mutant) => alive.has(mutant)).length])
      .sort((a, b) => b[1] - a[1]);
    take(best[0]);
  }

  return [...kills.keys()].filter((name) => !needed.has(name));
}

// Only a spec whose own source was mutated is judged: another spec reaches that source through its imports,
// and its tests are there for code this run did not mutate.
export function explainRedundantTests(files, spec, isInScope = () => true) {
  const ownSource = spec.replace(/\.spec\.ts$/, '.ts');

  if (!files[ownSource] || !isInScope(ownSource)) return [];

  const redundant = new Set(redundantTests(files, spec, isInScope));
  const mutants = Object.entries(files)
    .filter(([file]) => isInScope(file))
    .flatMap(([, file]) => file.mutants);
  const killersIn = ({ killedTests }) => killedTests.filter((test) => test.file === spec).map(({ name }) => name);

  return [...redundant].map((name) => {
    const killed = mutants.filter((mutant) => killersIn(mutant).includes(name));
    const others = new Set(killed.flatMap(killersIn).filter((killer) => !redundant.has(killer)));

    return { name, kills: killed.length, others: others.size };
  });
}

// Redundant tests of every spec that ran a mutant, titled from the spec source in `testFiles`.
export function collectRedundantTests(files, testFiles = {}) {
  const tests = new Map();

  Object.values(files)
    .flatMap((file) => file.mutants)
    .flatMap(({ coveredTests }) => coveredTests)
    .filter(({ file }) => file)
    .forEach((test) => tests.set(`${test.file}#${test.name}`, test));

  const specs = [...new Set([...tests.values()].map(({ file }) => file))].sort();

  return specs.flatMap((spec) => {
    const source = testFiles[spec]?.source ?? '';

    return explainRedundantTests(files, spec).map(({ name, ...why }) => ({
      ...tests.get(`${spec}#${name}`),
      title: testTitle(source, name),
      ...why,
    }));
  });
}

// Every test that ran a surviving mutant and still passed, the one that ran the most first.
export function collectWeakTests(survivors) {
  const weak = new Map();

  for (const { coveredBy } of survivors) {
    for (const test of coveredBy) {
      const key = `${test.file ?? ''}#${test.name}`;
      weak.set(key, { ...test, survivors: (weak.get(key)?.survivors ?? 0) + 1 });
    }
  }

  return [...weak.values()].sort(
    (a, b) =>
      b.survivors - a.survivors ||
      Number(!a.file) - Number(!b.file) ||
      (a.file ?? '').localeCompare(b.file ?? '') ||
      (a.line ?? Infinity) - (b.line ?? Infinity) ||
      a.name.localeCompare(b.name),
  );
}

// WebStorm's `$FILE_PATH$` output filter links only absolute paths, and an IDE console is not a TTY;
// a terminal links relative ones, and a CI log reads better without the runner's checkout path.
export const wantsAbsolutePaths = (options) => options['absolute-paths'] === true || (!process.stdout.isTTY && !process.env['CI']);

export function withAbsolutePaths(survivors, cwd = process.cwd()) {
  const absolute = (test) => (test.file ? { ...test, file: resolve(cwd, test.file) } : test);

  return survivors.map((survivor) => ({ ...survivor, file: resolve(cwd, survivor.file), coveredBy: survivor.coveredBy.map(absolute) }));
}

const position = ({ file = '?', line, column }) => (line ? `${file}:${line}:${column}` : file);

export function formatSurvivors(survivors) {
  if (survivors.length === 0) return ['mutation-survivors: no survived or uncovered mutants'];

  const lines = ['Mutants to kill:'];
  let currentFile;

  for (const { file, line, column, status, mutator, original, replacement, coveredBy } of survivors) {
    if (currentFile && file !== currentFile) lines.push('');
    currentFile = file;

    lines.push(`${file}:${line}:${column}  ${status}  ${mutator}  \`${original}\` → \`${replacement}\``);

    if (coveredBy.length > 0) {
      const more = coveredBy.length > MAX_TESTS ? ` (+${coveredBy.length - MAX_TESTS})` : '';
      lines.push(
        `    covered by: ${coveredBy
          .slice(0, MAX_TESTS)
          .map(({ name }) => name)
          .join('; ')}${more}`,
      );
    }
  }

  const weakTests = collectWeakTests(survivors);

  if (weakTests.length > 0) {
    lines.push('', 'Tests that ran them and stayed green:');
    weakTests.slice(0, MAX_WEAK_TESTS).forEach((test) => lines.push(`${position(test)}  ${test.name}  (${test.survivors} survived)`));
    if (weakTests.length > MAX_WEAK_TESTS) lines.push(`… and ${weakTests.length - MAX_WEAK_TESTS} more, all of them in --json`);
  }

  const survived = survivors.filter(({ status }) => status === 'Survived').length;
  const fileCount = new Set(survivors.map(({ file }) => file)).size;

  return [...lines, '', `${survived} survived, ${survivors.length - survived} no coverage in ${fileCount} file(s)`];
}

export const redundantReason = ({ kills, others }) =>
  kills === 0 ? 'it kills no mutant' : `each of the ${kills} mutant(s) it kills is also killed by ${others} other test(s) of this spec`;

const plain = (_format, text) => text;

// `paint` is util.styleText or a stand-in with its signature.
export function formatRedundantTests(tests, paint = plain) {
  return [
    paint(['bold', 'red'], `${tests.length} redundant \`it\`: no mutant is killed by them alone.`),
    ...tests.flatMap((test) => ['', paint('red', `✖ ${position(test)}  ${test.title}`), paint('dim', `    ${redundantReason(test)}`)]),
    '',
    paint('yellow', 'Candidates for deletion, not a verdict: keep a test that pins a scenario no mutator expresses.'),
  ];
}

export function mutationSurvivors(options, cwd = process.cwd()) {
  const requested = optionList(options, 'report');
  const reportFiles = (requested.length > 0 ? requested : globSync('reports/mutation/**/mutation.json', { cwd }))
    .map((file) => resolve(cwd, file))
    .sort((a, b) => statSync(a).mtimeMs - statSync(b).mtimeMs);

  if (reportFiles.length === 0) {
    console.error('mutation-survivors: no reports/mutation/**/mutation.json; run test:mutation first');
    return 1;
  }

  const collected = collectSurvivors(mergeReports(reportFiles.map((file) => JSON.parse(readFileSync(file, 'utf8')))));
  const survivors = wantsAbsolutePaths(options) ? withAbsolutePaths(collected, cwd) : collected;

  console.info(
    options.json === true ?
      JSON.stringify({ mutants: survivors, tests: collectWeakTests(survivors) }, null, 2)
    : formatSurvivors(survivors).join('\n'),
  );

  return 0;
}
