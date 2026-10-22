import angularPlugin from '@analogjs/vite-plugin-angular';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STRYKER_LOCALIZE_ENV, STRYKER_PROVIDERS_ENV, STRYKER_ZONE_ENV } from './env.js';

export const UNIT_TEST_BUILDER = '@angular/build:unit-test';

const SINGLE_INSTANCE = ['@angular/core', '@angular/common', '@angular/compiler', '@angular/platform-browser', 'rxjs'];

const angular = angularPlugin.default ?? angularPlugin;

function buildOptions(projectConfig, buildTarget) {
  const [, target = 'build', configuration] = buildTarget?.split(':') ?? [];
  const build = projectConfig.architect?.[target] ?? {};

  return { ...build.options, ...(configuration ? build.configurations?.[configuration] : {}) };
}

export function angularTestTarget(root = process.cwd(), project) {
  const workspace = JSON.parse(readFileSync(resolve(root, 'angular.json'), 'utf8'));
  const matches = Object.entries(workspace.projects ?? {}).filter(([name, config]) =>
    project ? name === project : config.architect?.test?.builder === UNIT_TEST_BUILDER,
  );

  if (matches.length !== 1) {
    const found = matches.map(([name]) => name).join(', ') || 'none';
    throw new Error(`angular.json: expected one project with a ${UNIT_TEST_BUILDER} test target, found ${found}; pass { project }`);
  }

  const [[, projectConfig]] = matches;
  const { options = {} } = projectConfig.architect.test;
  const polyfills = [buildOptions(projectConfig, options.buildTarget).polyfills ?? []].flat();

  return {
    include: options.include ?? ['**/*.spec.ts'],
    setupFiles: (options.setupFiles ?? []).map((file) => resolve(root, file)),
    providersFile: options.providersFile ? resolve(root, options.providersFile) : undefined,
    tsConfig: resolve(root, options.tsConfig ?? 'tsconfig.spec.json'),
    localize: polyfills.includes('@angular/localize/init'),
    zone: polyfills.some((polyfill) => polyfill.startsWith('zone.js')),
  };
}

// The builder's `runnerConfig` neither compiles Angular nor starts TestBed, and Stryker runs Vitest without the builder.
// A shard, CI reporters and coverage would split or slow every mutant run, so they are dropped. The runner forces one
// worker thread, and a thread refuses the `--max-old-space-size` the CI forks pool passes, so the pool settings go too.
export function createStrykerVitestConfig(runnerConfig = {}, { root = process.cwd(), project } = {}) {
  const target = angularTestTarget(root, project);
  const test = { ...runnerConfig.test };

  delete test.shard;
  delete test.reporters;
  delete test.pool;
  delete test.execArgv;
  delete test.maxWorkers;

  return {
    ...runnerConfig,
    plugins: [angular({ tsconfig: target.tsConfig }), ...(runnerConfig.plugins ?? [])],
    // The TestBed started by the setup file must be the one the specs import.
    resolve: { ...runnerConfig.resolve, tsconfigPaths: true, dedupe: [...(runnerConfig.resolve?.dedupe ?? []), ...SINGLE_INSTANCE] },
    server: { ...runnerConfig.server, fs: { ...runnerConfig.server?.fs, strict: false } },
    test: {
      ...test,
      environment: test.environment ?? 'happy-dom',
      include: target.include,
      setupFiles: [fileURLToPath(new URL('./angular-testbed.js', import.meta.url)), ...target.setupFiles],
      env: {
        ...test.env,
        [STRYKER_PROVIDERS_ENV]: target.providersFile ?? '',
        [STRYKER_LOCALIZE_ENV]: String(target.localize),
        [STRYKER_ZONE_ENV]: String(target.zone),
      },
      server: { ...test.server, deps: { ...test.server?.deps, inline: [...(test.server?.deps?.inline ?? []), 'vitest-auto-spy'] } },
      reporters: ['default'],
      coverage: { ...test.coverage, enabled: false },
    },
  };
}
