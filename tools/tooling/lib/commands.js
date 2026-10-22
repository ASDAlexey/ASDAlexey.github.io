import { fileURLToPath } from 'node:url';
import madge from 'madge';
import { optionList, optionString, optionsToArgs } from './options.js';
import { parallelWorkers } from './resources.js';
import { resolvePackageBin, resolvePackageFile, runNode, runNodeCaptured, runNodeSync, runParallel } from './process.js';
import { changedSince, isCheckRun, trackedChanges } from './tree-changes.js';
import { prettierArgs, prettierEnv, prettierTargets } from './prettier-args.js';
import { eslintCacheArgs } from './eslint-args.js';
import { runTests } from './test-runner.js';
import { runMutation } from './mutation.js';
import { mutationSurvivors } from './mutation-survivors.js';
import { mergeCoverage } from './merge-coverage.js';

const eslintCli = resolvePackageBin('eslint', 'eslint');
const prettierCli = resolvePackageBin('prettier', 'prettier');
const stylelintCli = resolvePackageBin('stylelint', 'stylelint');
// ngc, not tsc: tsc passes a broken template of a test host component in a spec.
const specTypeCheckCli = resolvePackageFile('@angular/compiler-cli', 'bundles/src/bin/ngc.js');
const jscpdCli = resolvePackageBin('jscpd', 'jscpd');

const ESLINT_WORKER_MB = 2800;
// The base process plus stylelint, which runs beside ESLint in code-quality.
const ESLINT_BASE_MB = 5000;
const ESLINT_MAX_WORKERS = 4;

function eslintConcurrencyArgs() {
  return Math.min(parallelWorkers(ESLINT_WORKER_MB, ESLINT_BASE_MB), ESLINT_MAX_WORKERS);
}

// ESLint has no cache by default, and with type-aware rules a full run costs more than the rest
// of code-quality combined. The cache lives in node_modules/.cache so no .gitignore entry is needed.
const ESLINT_CLI_ARGS = ['.', ...eslintCacheArgs({}), '--concurrency', String(eslintConcurrencyArgs()), '--max-warnings', '0'];

function specTypeCheckArgs(options) {
  return ['--project', optionString(options, 'project', 'tsconfig.spec.json'), '--noEmit'];
}

function typeCheckSpecs(options) {
  return runNodeSync(specTypeCheckCli, specTypeCheckArgs(options));
}

async function circular(options) {
  const source = optionString(options, 'source', './src');
  const result = await madge(source, {
    fileExtensions: ['ts'],
    tsConfig: optionString(options, 'tsconfig', './tsconfig.json'),
    excludeRegExp: [/\.spec\.ts$/, /\.mock\.ts$/, /\.constant\.ts$/, /\.util\.spec\.ts$/, /node_modules/],
    detectiveOptions: { ts: { mixedImports: true, skipTypeImports: true } },
    cache: true,
    baseDir: process.cwd(),
  });
  const cycles = result.circular();
  if (!cycles.length) {
    console.info(`No circular dependencies found (checked ${Object.keys(result.obj()).length} files)`);
    return 0;
  }
  console.error(`Found ${cycles.length} circular dependencies:`);
  cycles.forEach((cycle, index) => console.error(`${index + 1}. ${cycle.join(' -> ')}`));
  return 1;
}

async function codeQuality(options) {
  const check = isCheckRun(options);
  const before = check ? trackedChanges() : undefined;
  const targets = prettierTargets(options, 'prettier-glob');

  if (check) {
    const formatStatus = runNodeSync(prettierCli, prettierArgs('check', targets), { env: prettierEnv() });
    if (formatStatus) return formatStatus;
  }

  const typeCheck = await runNodeCaptured(specTypeCheckCli, specTypeCheckArgs(options));
  if (typeCheck.output) process.stdout.write(typeCheck.output);
  if (typeCheck.status) return typeCheck.status;

  let status = runNodeSync(prettierCli, prettierArgs('write', targets), { env: prettierEnv() });
  if (status) return status;
  status = await runParallel([
    { executable: eslintCli, args: optionList(options, 'eslint-arg').length ? optionList(options, 'eslint-arg') : ESLINT_CLI_ARGS },
    { executable: stylelintCli, args: [optionString(options, 'stylelint-glob', './src/**/*.scss'), '--cache', '--max-warnings', '0'] },
  ]);
  if (!check) return status;

  const changed = changedSince(before);
  if (changed.length) {
    console.error(`code-quality changed ${changed.length} tracked file(s); run it locally and commit the result:`);
    changed.forEach((name) => console.error(`  ${name}`));
    return 1;
  }
  return status;
}

function prettier(options, positionals, passthrough) {
  const targets = positionals.length ? positionals : prettierTargets(options, 'glob');
  const mode = options.check === true ? 'check' : 'write';

  return runNodeSync(prettierCli, [...prettierArgs(mode, targets), ...passthrough], { env: prettierEnv() });
}

function eslint(options, positionals, passthrough) {
  const cacheArgs = eslintCacheArgs(options);
  const concurrencyArgs = 'concurrency' in options ? [] : ['--concurrency', String(eslintConcurrencyArgs())];
  const warningArgs = 'max-warnings' in options ? [] : ['--max-warnings', '0'];
  return runNodeSync(eslintCli, [
    ...(positionals.length ? positionals : ['.']),
    ...cacheArgs,
    ...concurrencyArgs,
    ...warningArgs,
    ...optionsToArgs(options),
    ...passthrough,
  ]);
}

function stylelint(options, positionals, passthrough) {
  const targets = positionals.length ? positionals : [optionString(options, 'glob', './src/**/*.scss')];
  const fix = options.fix === true ? ['--fix'] : [];

  return runNodeSync(stylelintCli, [...targets, '--cache', '--max-warnings', '0', ...fix, ...passthrough]);
}

export const commands = {
  'type-check-specs': ({ options }) => typeCheckSpecs(options),
  'check-circular-dependencies': ({ options }) => circular(options),
  'code-quality': ({ options }) => codeQuality(options),
  test: ({ options, passthrough }) => runTests(options, passthrough),
  mutation: ({ options, passthrough }) => runMutation(options, passthrough),
  'mutation-survivors': ({ options }) => mutationSurvivors(options),
  'merge-coverage': ({ options }) => mergeCoverage({ dir: optionString(options, 'dir', 'coverage') }),
  prettier: ({ options, positionals, passthrough }) => prettier(options, positionals, passthrough),
  eslint: ({ options, positionals, passthrough }) => eslint(options, positionals, passthrough),
  stylelint: ({ options, positionals, passthrough }) => stylelint(options, positionals, passthrough),
  jscpd: ({ options, positionals, passthrough }) =>
    runNode(jscpdCli, [
      '--config',
      optionString(options, 'config', fileURLToPath(new URL('../jscpd/typescript-scss.json', import.meta.url))),
      ...positionals,
      ...passthrough,
    ]),
};
