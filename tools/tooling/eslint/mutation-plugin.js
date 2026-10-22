import { existsSync, globSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, matchesGlob, relative, resolve, sep } from 'node:path';
import { explainRedundantTests, locateTest, mergeReports, redundantReason, snippet, UNDETECTED } from '../lib/mutation-survivors.js';

const DEFAULT_REPORTS = 'reports/mutation/**/mutation.json';
const MAX_TEXT = 80;
const MAX_MISSING = 5;

let cached = { key: '', files: {} };

// An IDE may run ESLint from a nested package.json, while reports and their paths
// are relative to the Stryker project root.
function projectRoot(filename, fallback) {
  for (let dir = dirname(filename); dir !== dirname(dir); dir = dirname(dir)) {
    if (existsSync(join(dir, 'stryker.config.mjs'))) return dir;
  }

  return fallback;
}

function loadReports(cwd, pattern) {
  const reports = globSync(pattern, { cwd })
    .map((file) => resolve(cwd, file))
    .map((file) => ({ file, mtime: statSync(file).mtimeMs }))
    .sort((a, b) => a.mtime - b.mtime);
  const key = reports.map(({ file, mtime }) => `${file}@${mtime}`).join('|');

  if (key !== cached.key) {
    cached = { key, files: mergeReports(reports.map(({ file }) => JSON.parse(readFileSync(file, 'utf8')))) };
  }

  return cached.files;
}

// Stryker `mutate` globs, `!` for an exclusion; without them every file of the report counts.
function inScope(mutate) {
  if (!mutate) return () => true;

  const include = mutate.filter((glob) => !glob.startsWith('!'));
  const exclude = mutate.filter((glob) => glob.startsWith('!')).map((glob) => glob.slice(1));

  return (file) => include.some((glob) => matchesGlob(file, glob)) && !exclude.some((glob) => matchesGlob(file, glob));
}

const byPosition = (a, b) => a.location.start.line - b.location.start.line || a.location.start.column - b.location.start.column;

// Undetected mutants a spec is answerable for, by source file: those its tests ran and passed on,
// and the uncovered ones of the source next to it. Each means an `it` with the right input is missing.
function undetectedFor(files, specFile, isInScope) {
  const ownSource = specFile.replace(/\.spec\.ts$/, '.ts');
  const undetected = [];

  for (const [file, { source, mutants }] of Object.entries(files)) {
    if (!isInScope(file)) continue;

    mutants
      .filter(({ status }) => UNDETECTED.has(status))
      .filter(({ coveredTests = [] }) =>
        coveredTests.length > 0 ? coveredTests.some((test) => test.file === specFile) : file === ownSource,
      )
      .sort(byPosition)
      .forEach((mutant) => undetected.push({ file, original: snippet(source, mutant.location), ...mutant }));
  }

  return undetected;
}

const HINTS = {
  ArithmeticOperator: 'no test checks the computed value',
  ArrayDeclaration: 'no test checks the array contents',
  ArrowFunction: 'no test calls this function and checks its result',
  AssignmentOperator: 'no test checks the assigned value',
  BlockStatement: 'no test notices the block emptied: assert what it does',
  BooleanLiteral: 'no test depends on this value',
  EqualityOperator: 'no test sits on the other side of this comparison: add the boundary case',
  LogicalOperator: 'no test tells `&&` from `||` (or `??`): add a case where only one side holds',
  MethodExpression: 'no test tells the two calls apart: add an input where they differ',
  ObjectLiteral: 'no test checks the object fields',
  OptionalChaining: 'no test passes null or undefined here',
  Regex: 'no test hits the edge of this pattern',
  StringLiteral: 'no test checks this string',
  UnaryOperator: 'no test checks the sign or negation',
  UpdateOperator: 'no test checks the counter value',
};

function hint({ status, mutatorName, replacement }) {
  if (status === 'NoCoverage') return 'no test reaches this code: add an `it` that does';
  if (mutatorName === 'ConditionalExpression' && ['true', 'false'].includes(replacement)) {
    return `no test needs this condition to be ${replacement === 'false' ? 'true' : 'false'}: add an \`it\` where it is`;
  }

  return HINTS[mutatorName] ?? 'no test tells them apart: add an input where they differ';
}

const isDescribe = (node) =>
  node.type === 'ExpressionStatement' &&
  node.expression.type === 'CallExpression' &&
  [node.expression.callee, node.expression.callee.object].some((callee) => callee?.type === 'Identifier' && callee.name === 'describe');

const shorten = (text) => {
  const flat = text.replace(/\s+/g, ' ').trim();

  return flat.length > MAX_TEXT ? `${flat.slice(0, MAX_TEXT - 1)}…` : flat;
};

// Same Expected/Actual pair the Stryker VS Code extension shows, but spliced by position rather than by the
// first textual match, which lands on the wrong `''` when a line repeats the mutated text.
function expectedActual(source, { start, end }, replacement) {
  const lines = source.split(/\r?\n/).slice(start.line - 1, end.line);
  const actual = `${lines[0].slice(0, start.column - 1)}${replacement}${lines.at(-1).slice(end.column - 1)}`.split('\n');
  const indent = Math.min(...lines.filter((line) => line.trim() !== '').map((line) => line.length - line.trimStart().length));
  const dedent = (line) => (line.slice(0, indent).trim() === '' ? line.slice(indent) : line);

  return { expected: lines.map(dedent).join('\n'), actual: actual.map(dedent).join('\n') };
}

const loc = ({ start, end }) => ({
  start: { line: start.line, column: start.column - 1 },
  end: { line: end.line, column: end.column - 1 },
});

const survivors = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Show the mutants that survived the last Stryker run at their place in the source' },
    schema: [
      {
        type: 'object',
        properties: { reports: { type: 'string' }, mutate: { type: 'array', items: { type: 'string' } } },
        additionalProperties: false,
      },
    ],
    messages: {
      Survived: '{{mutator}} Survived (Ln {{line}}, Col {{column}})\nExpected: {{expected}}\nActual:   {{actual}}',
      NoCoverage: '{{mutator}} NoCoverage (Ln {{line}}, Col {{column}})\nExpected: {{expected}}\nActual:   {{actual}}',
      MissingTest: 'Missing `it` for {{file}}:{{line}}: `{{original}}` → `{{replacement}}` goes unnoticed; {{hint}}',
      MoreMissing: '…and {{count}} more mutant(s) without an `it`, underlined in {{file}}',
      Redundant: 'Redundant `it`, a candidate for deletion: {{reason}}',
    },
  },
  create(context) {
    // The lint gate stays off a local report: `--max-warnings 0` would fail on it, and CI gates mutants in its own job.
    if (process.env['CI']) return {};

    const pattern = context.options[0]?.reports ?? DEFAULT_REPORTS;
    const isInScope = inScope(context.options[0]?.mutate);
    const root = projectRoot(context.filename, context.cwd);
    const file = relative(root, context.filename).split(sep).join('/');

    function reportSpec(program, files) {
      const text = context.sourceCode.text;
      const anchor = program.body.find(isDescribe)?.expression.callee ?? program;
      const missing = undetectedFor(files, file, isInScope);

      for (const mutant of missing.slice(0, MAX_MISSING)) {
        context.report({
          node: anchor,
          messageId: 'MissingTest',
          data: {
            file: basename(mutant.file),
            line: String(mutant.location.start.line),
            original: mutant.original,
            replacement: shorten(mutant.replacement),
            hint: hint(mutant),
          },
        });
      }

      if (missing.length > MAX_MISSING) {
        const sources = [...new Set(missing.slice(MAX_MISSING).map((mutant) => basename(mutant.file)))].join(', ');
        context.report({ node: anchor, messageId: 'MoreMissing', data: { count: String(missing.length - MAX_MISSING), file: sources } });
      }

      for (const { name, ...why } of explainRedundantTests(files, file, isInScope)) {
        const { line, column } = locateTest(text, name);

        if (line === undefined || column === undefined) continue;

        const source = text.split('\n')[line - 1];
        const end = source.indexOf(source[column - 2], column - 1) + 2;
        context.report({
          loc: loc({ start: { line, column: column - 1 }, end: { line, column: end } }),
          messageId: 'Redundant',
          data: { reason: redundantReason(why) },
        });
      }
    }

    return {
      Program(program) {
        const files = loadReports(root, pattern);
        const report = files[file];

        if (file.endsWith('.spec.ts')) reportSpec(program, files);

        // Positions from a report of other source text would point at the wrong code.
        if (!report || !isInScope(file) || report.source !== context.sourceCode.text) return;

        for (const mutant of [...report.mutants].sort(byPosition)) {
          if (!UNDETECTED.has(mutant.status)) continue;

          context.report({
            loc: loc(mutant.location),
            messageId: mutant.status,
            data: {
              mutator: mutant.mutatorName,
              line: String(mutant.location.start.line),
              column: String(mutant.location.start.column),
              ...expectedActual(report.source, mutant.location, mutant.replacement),
            },
          });
        }
      },
    };
  },
};

export const mutationPlugin = { meta: { name: 'mutation' }, rules: { survivors } };
