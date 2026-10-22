import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { testWorkerHeapMb, testWorkers } from '../lib/resources.js';

export const COVERAGE_THRESHOLDS = Object.freeze({ statements: 100, branches: 100, functions: 100, lines: 100 });

export const COVERAGE_THRESHOLDS_FILE = 'coverage-thresholds.json';
export const COVERAGE_REPORTERS = Object.freeze(['text-summary', 'json-summary', 'json', 'lcov', 'cobertura']);
export const SHARD_COVERAGE_REPORTERS = Object.freeze(['text-summary', 'json']);

// The project's file wins over the preset. A broken file fails the run: a typo must not switch the gate off.
export function resolveCoverageThresholds(root = process.cwd()) {
  const file = join(root, COVERAGE_THRESHOLDS_FILE);

  if (!existsSync(file)) {
    return { ...COVERAGE_THRESHOLDS };
  }

  const thresholds = JSON.parse(readFileSync(file, 'utf8'));
  const metrics = Object.keys(COVERAGE_THRESHOLDS);
  const keys = thresholds && typeof thresholds === 'object' && !Array.isArray(thresholds) ? Object.keys(thresholds) : [];
  const valid =
    keys.length === metrics.length &&
    metrics.every((metric) => Number.isFinite(thresholds[metric]) && thresholds[metric] >= 0 && thresholds[metric] <= 100);

  if (!valid) {
    throw new Error(`${file} must set exactly ${metrics.join(', ')} to numbers from 0 to 100`);
  }

  return Object.fromEntries(metrics.map((metric) => [metric, thresholds[metric]]));
}

export const COVERAGE_EXCLUDE = Object.freeze([
  '**/*.spec.ts',
  '**/*.mock.ts',
  '**/*.interface.ts',
  '**/*.type.ts',
  '**/*.constant.ts',
  '**/*.routes.ts',
  '**/*.generated.ts',
  // The coverage provider is loaded inside the worker and would instrument itself into the report.
  'tools/**',
]);

/**
 * The Vitest runner config of the app (`runnerConfig` of `@angular/build:unit-test`).
 * Only `alias` is the app's own: tsconfig paths the builder does not resolve, and module stubs.
 */
export function createVitestConfig({ alias = [], root = process.cwd() } = {}) {
  const env = process.env;
  const isCI = Boolean(env.CI);
  const shardIndex = env.CI_NODE_INDEX;
  const isSharded = Boolean(shardIndex) && Number(env.CI_NODE_TOTAL) > 1;
  const pool =
    env.SPECS_POOL === 'forks' || env.SPECS_POOL === 'threads' ? env.SPECS_POOL
    : isCI ? 'forks'
    : 'threads';
  const maxWorkers = Number(env.SPECS_MAX_WORKERS) || testWorkers(isCI);
  const workerHeapMb = Number(env.SPECS_WORKER_HEAP_MB) || testWorkerHeapMb(maxWorkers);

  return {
    resolve: { alias },
    test: {
      pool,
      // a worker thread rejects V8 flags and shares the process heap, so only forks get a cap
      ...(pool === 'forks' ? { execArgv: [`--max-old-space-size=${workerHeapMb}`] } : {}),
      ...(isSharded ? { shard: `${shardIndex}/${env.CI_NODE_TOTAL}` } : {}),
      isolate: env.SPECS_ISOLATE === 'true',
      fsModuleCache: false,
      maxWorkers,
      clearMocks: true,
      sequence: { hooks: 'list' },
      globals: true,
      environment: 'happy-dom',
      // one window is shared by every file of a worker, so a navigation would leak into the next file
      environmentOptions: {
        happyDOM: {
          settings: { navigation: { disableMainFrameNavigation: true, disableChildFrameNavigation: true, disableFallbackToSetURL: true } },
        },
      },
      reporters: [
        'default',
        'vitest-auto-spy/perf-reporter',
        ...(isCI ? [['junit', { outputFile: env.SPECS_JUNIT_FILE ?? 'junit.xml' }]] : []),
      ],
      coverage: {
        provider: 'custom',
        customProviderModule: fileURLToPath(new URL('./coverage-provider.js', import.meta.url)),
        // `json` is the per-file map `tooling merge-coverage` needs to merge the shards; a shard writes nothing else
        reporter: env.SPECS_COV_REPORTERS?.split(',').filter(Boolean) ?? (isSharded ? SHARD_COVERAGE_REPORTERS : COVERAGE_REPORTERS),
        // the CLI --coverage.* flags never reach this runner config, so two local runs share a folder without it
        reportsDirectory: env.SPECS_COVERAGE_DIR || (isCI || isSharded ? `coverage/shard-${shardIndex || 1}` : 'coverage'),
        exclude: [...COVERAGE_EXCLUDE],
        // a shard sees part of the suite; `tooling merge-coverage` gates the merged report instead
        ...(isSharded ? {} : { thresholds: resolveCoverageThresholds(root) }),
      },
    },
  };
}
