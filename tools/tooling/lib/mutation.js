import { existsSync, globSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, matchesGlob, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { styleText } from 'node:util';
import { MUTATION_SCOPES_ENV, MUTATION_SHARD_ENV, mutationReportDir, parseShard } from '../stryker/config.js';
import { optionList, optionString } from './options.js';
import {
  collectRedundantTests,
  collectSurvivors,
  formatRedundantTests,
  formatSurvivors,
  mergeReports,
  wantsAbsolutePaths,
  withAbsolutePaths,
} from './mutation-survivors.js';
import { resolvePackageBin, runNode } from './process.js';

// A spec stands for the file it tests, so the command can be run on either from the IDE.
export const sourceOfSpec = (file) => {
  const source = file.replace(/\.spec\.ts$/, '.ts');

  return source !== file && existsSync(source) ? source : file;
};

export function resolveMutateFiles(globs, cwd = process.cwd()) {
  const exclude = globs.filter((glob) => glob.startsWith('!')).map((glob) => glob.slice(1));
  const files = globs.filter((glob) => !glob.startsWith('!')).flatMap((glob) => globSync(glob, { cwd }));

  return [...new Set(files)].filter((file) => !exclude.some((glob) => matchesGlob(file, glob))).sort();
}

// Largest file first onto the lightest shard: file size stands in for the mutant count, and the split
// stays deterministic, so every parallel job computes the same one without talking to the others.
export function shardFiles(files, { index, total }, sizeOf = (file) => statSync(file).size) {
  const shards = Array.from({ length: total }, () => ({ size: 0, files: [] }));
  const bySize = files.map((file) => ({ file, size: sizeOf(file) })).sort((a, b) => b.size - a.size || a.file.localeCompare(b.file));

  for (const { file, size } of bySize) {
    const lightest = shards.reduce((min, shard) => (shard.size < min.size ? shard : min));
    lightest.size += size;
    lightest.files.push(file);
  }

  return shards[index - 1].files.sort();
}

// Stryker reports every file of its incremental file, mutated this run or not, and gates on them all.
// A bailed run kept only the first killer of each mutant, and reusing it would make other tests look redundant.
export function pruneIncrementalFile(file, keep, cwd = process.cwd()) {
  if (!file || !existsSync(file)) return;

  const kept = new Set(keep.map((name) => relative(cwd, resolve(cwd, name))));
  const report = JSON.parse(readFileSync(file, 'utf8'));

  if (report.config?.disableBail !== true) {
    rmSync(file);
    return;
  }
  report.files = Object.fromEntries(Object.entries(report.files ?? {}).filter(([name]) => kept.has(name)));
  writeFileSync(file, JSON.stringify(report));
}

function requestedShard(options) {
  const { CI_NODE_INDEX, CI_NODE_TOTAL } = process.env;

  return optionString(options, 'shard', CI_NODE_INDEX && CI_NODE_TOTAL ? `${CI_NODE_INDEX}/${CI_NODE_TOTAL}` : '1/1');
}

export function formatDuration(ms) {
  const seconds = Math.round(ms / 1000);

  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}

const reportTime = (file) => (existsSync(file) ? statSync(file).mtimeMs : 0);

// A redundant `it` is a heuristic over greedy mutant coverage, so it is printed but never fails the run.
function printReport(reportFile, absolutePaths, cwd) {
  const report = JSON.parse(readFileSync(reportFile, 'utf8'));
  const files = mergeReports([report]);
  const collected = collectSurvivors(files);
  const survivors = absolutePaths ? withAbsolutePaths(collected, cwd) : collected;
  const redundant = collectRedundantTests(files, report.testFiles).map((test) =>
    absolutePaths ? { ...test, file: resolve(cwd, test.file) } : test,
  );

  if (survivors.length > 0) console.info(['', ...formatSurvivors(survivors)].join('\n'));
  // CI logs render ANSI colours although they are not a TTY, where styleText would strip them.
  const paint = (format, text) => styleText(format, text, { stream: process.stderr, validateStream: !process.env['CI'] });

  if (redundant.length > 0) console.error(['', ...formatRedundantTests(redundant, paint)].join('\n'));

  return redundant.length;
}

export async function runMutation(options, passthrough, { run = runNode, now = () => performance.now(), cwd = process.cwd() } = {}) {
  const startedAt = now();
  const configFile = resolve(optionString(options, 'config', 'stryker.config.mjs'));
  const scopes = optionList(options, 'scope');
  const shardValue = requestedShard(options);
  const shard = parseShard(shardValue);

  if (!existsSync(configFile)) {
    console.error(`mutation: ${configFile} not found`);
    return 1;
  }

  if (scopes.length > 0) process.env[MUTATION_SCOPES_ENV] = scopes.join(',');
  process.env[MUTATION_SHARD_ENV] = shardValue;

  const { default: config } = await import(pathToFileURL(configFile).href);
  const reportFile = resolve(cwd, config.jsonReporter?.fileName ?? join(mutationReportDir(), 'mutation.json'));
  const timed = async (args) => {
    const reportBefore = reportTime(reportFile);
    const status = await run(resolvePackageBin('@stryker-mutator/core', 'stryker'), args);
    if (reportTime(reportFile) !== reportBefore) printReport(reportFile, wantsAbsolutePaths(options), cwd);

    console.info(`mutation: finished in ${formatDuration(now() - startedAt)}`);
    return status;
  };
  const strykerArgs = [...['incremental', 'force'].filter((flag) => options[flag] === true).map((flag) => `--${flag}`), ...passthrough];

  const adHocMutate = optionList(options, 'mutate').map(sourceOfSpec);

  if (adHocMutate.length > 0) {
    const adHocIncrementalFile = join(mutationReportDir(), 'ad-hoc', 'stryker-incremental.json');
    rmSync(adHocIncrementalFile, { force: true });

    return timed(['run', configFile, '--incrementalFile', adHocIncrementalFile, '--mutate', adHocMutate.join(','), ...strykerArgs]);
  }

  const files = resolveMutateFiles(config.mutate ?? []);

  if (files.length === 0) {
    console.info('mutation: no mutation scope is enabled, nothing to mutate');
    return 0;
  }

  const shardOwn = shard.total === 1 ? files : shardFiles(files, shard);

  if (shardOwn.length === 0) {
    console.info(`mutation: shard ${shardValue} got none of ${files.length} file(s), nothing to mutate`);
    return 0;
  }

  pruneIncrementalFile(config.incrementalFile, shardOwn);
  console.info(`mutation: shard ${shardValue} mutates ${shardOwn.length} of ${files.length} file(s)`);

  return timed(['run', configFile, '--mutate', shardOwn.join(','), ...strykerArgs]);
}
