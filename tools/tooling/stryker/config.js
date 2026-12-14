import { fileURLToPath } from 'node:url';
import { testWorkers } from '../lib/resources.js';
import { ANGULAR_IGNORER } from './angular-ignorer.js';

export const MUTATION_SCOPES_ENV = 'MUTATION_SCOPES';

export const MUTATION_SHARD_ENV = 'MUTATION_SHARD';

export const MUTATE_EXCLUDE = Object.freeze([
  '**/*.spec.ts',
  '**/*.mock.ts',
  '**/index.ts',
  '**/test-setup.ts',
  '**/*.interface.ts',
  '**/*.type.ts',
  '**/*.constant.ts',
  '**/*.enum.ts',
  '**/*.module.ts',
  '**/*.routes.ts',
  '**/*.d.ts',
  '**/generated/**',
]);

export const STRYKER_IGNORE_PATTERNS = Object.freeze([
  '.agents',
  '.bun',
  '.claude',
  '.angular',
  '.vitest',
  '.stryker-tmp',
  'coverage',
  'dist',
  'reports',
  'tmp',
]);

export const MUTATION_REPORT_DIR = 'reports/mutation';

export function parseShard(value = '1/1') {
  const match = /^(\d+)\/(\d+)$/.exec(value);
  const index = Number(match?.[1]);
  const total = Number(match?.[2]);

  if (!match || index < 1 || index > total) {
    throw new Error(`Mutation shard must be k/n with 1 <= k <= n, got ${value}`);
  }

  return { index, total };
}

// Parallel CI jobs unpack their artifacts into one tree, so each shard keeps its own report folder.
export function mutationReportDir(shardValue = process.env[MUTATION_SHARD_ENV]) {
  const { index, total } = parseShard(shardValue);

  return total === 1 ? MUTATION_REPORT_DIR : `${MUTATION_REPORT_DIR}/shard-${index}`;
}

export function selectMutationScopes(scopes, requested = process.env[MUTATION_SCOPES_ENV]) {
  const names = Object.keys(scopes);
  const empty = names.filter((name) => !Array.isArray(scopes[name].mutate) || scopes[name].mutate.length === 0);

  if (empty.length > 0) {
    throw new Error(`Mutation scope ${empty.join(', ')} has no mutate globs`);
  }

  if (!requested) return names.filter((name) => scopes[name].enabled === true);
  if (requested === 'all') return names;

  const picked = [
    ...new Set(
      requested
        .split(',')
        .map((name) => name.trim())
        .filter(Boolean),
    ),
  ];
  const unknown = picked.filter((name) => !names.includes(name));

  if (unknown.length > 0) {
    throw new Error(`Unknown mutation scope ${unknown.join(', ')}; known: ${names.join(', ')}`);
  }

  return picked;
}

export function scopeMutateGlobs(scopes, exclude = [], requested = process.env[MUTATION_SCOPES_ENV]) {
  const globs = [...new Set(selectMutationScopes(scopes, requested).flatMap((name) => scopes[name].mutate))];

  return globs.length === 0 ? [] : [...globs, ...[...MUTATE_EXCLUDE, ...exclude].map((glob) => `!${glob}`)];
}

// break 100: a scope is switched on only once every mutant in it is killed or disabled with a reason.
export function createStrykerConfig({ scopes, vitestConfigFile = 'vitest.config.ts', exclude = [], ignorePatterns = [] }) {
  const reportDir = mutationReportDir();

  return {
    plugins: [
      '@stryker-mutator/*',
      ...['angular-ignorer.js', 'vitest5-runner.js'].map((file) => fileURLToPath(new URL(file, import.meta.url))),
    ],
    ignorers: [ANGULAR_IGNORER],
    // VITEST5_RUNNER of vitest5-runner.js, not imported so the config stays cheap to load from eslint.config.mjs.
    testRunner: 'vitest-5',
    vitest: { configFile: vitestConfigFile, related: true },
    coverageAnalysis: 'perTest',
    // Without bail a killed mutant lists every test that fails on it, which is what finds a redundant `it`.
    disableBail: true,
    mutate: scopeMutateGlobs(scopes, exclude),
    ignoreStatic: true,
    incrementalFile: `${reportDir}/stryker-incremental.json`,
    concurrency: testWorkers(Boolean(process.env['CI'])),
    ignorePatterns: [...STRYKER_IGNORE_PATTERNS, ...ignorePatterns],
    reporters: ['clear-text', 'progress', 'html', 'json'],
    htmlReporter: { fileName: `${reportDir}/mutation.html` },
    jsonReporter: { fileName: `${reportDir}/mutation.json` },
    clearTextReporter: { allowEmojis: false, logTests: false, reportTests: false, reportMutants: false },
    thresholds: { high: 100, low: 100, break: 100 },
    tempDirName: '.stryker-tmp',
    cleanTempDir: 'always',
  };
}
