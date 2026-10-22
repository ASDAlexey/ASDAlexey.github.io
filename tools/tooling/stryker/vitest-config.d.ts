import type { ViteUserConfig } from 'vitest/config';

export declare const UNIT_TEST_BUILDER: '@angular/build:unit-test';

export interface AngularTestTarget {
  include: string[];
  /** Absolute paths. */
  setupFiles: string[];
  providersFile?: string;
  tsConfig: string;
  /** `@angular/localize/init` is among the polyfills of the build the tests run against. */
  localize: boolean;
  /** zone.js is among those polyfills, so TestBed runs with zone change detection. */
  zone: boolean;
}

/** The `@angular/build:unit-test` target of `angular.json`, or of `project` when there are several. */
export declare function angularTestTarget(root?: string, project?: string): AngularTestTarget;

/**
 * The app's Vitest `runnerConfig`, made to run Angular specs without the unit-test builder, for
 * `vitestConfigFile` of the Stryker config.
 */
export declare function createStrykerVitestConfig(
  runnerConfig?: ViteUserConfig,
  options?: { root?: string; project?: string },
): ViteUserConfig;
