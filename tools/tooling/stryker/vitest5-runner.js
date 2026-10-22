import { PluginKind, commonTokens, declareFactoryPlugin, tokens } from '@stryker-mutator/api/plugin';
import { strykerPlugins as upstreamPlugins } from '@stryker-mutator/vitest-runner';

export const VITEST5_RUNNER = 'vitest-5';

// stryker-js #6210: runner 10.0.0 joins suite and test names with a space, Vitest 5 matches `testNamePattern`
// against names joined with ' > ', so no test runs and every mutant survives. Drop once upstream is fixed.
export function acceptVitest5Separator(config) {
  let pattern;

  Object.defineProperty(config, 'testNamePattern', {
    configurable: true,
    enumerable: true,
    get: () => pattern,
    set: (value) => {
      pattern = value instanceof RegExp ? new RegExp(value.source.replaceAll(' ', '(?: | > )'), value.flags) : value;
    },
  });
}

export class Vitest5TestRunner {
  #inner;

  constructor(inner) {
    this.#inner = inner;
  }

  capabilities() {
    return this.#inner.capabilities();
  }

  async init() {
    await this.#inner.init();
    this.#inner.ctx.projects.forEach((project) => acceptVitest5Separator(project.config));
  }

  dryRun(options) {
    return this.#inner.dryRun(options);
  }

  mutantRun(options) {
    return this.#inner.mutantRun(options);
  }

  dispose() {
    return this.#inner.dispose();
  }
}

function createVitest5TestRunner(injector) {
  return new Vitest5TestRunner(upstreamPlugins.find(({ name }) => name === 'vitest').factory(injector));
}
createVitest5TestRunner.inject = tokens(commonTokens.injector);

export const strykerPlugins = [declareFactoryPlugin(PluginKind.TestRunner, VITEST5_RUNNER, createVitest5TestRunner)];
