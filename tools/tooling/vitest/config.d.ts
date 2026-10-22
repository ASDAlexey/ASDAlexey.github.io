import type { AliasOptions } from 'vite';
import type { ViteUserConfig } from 'vitest/config';

export interface VitestConfigOptions {
  /** tsconfig paths the Angular builder does not resolve, and module stubs. */
  alias?: AliasOptions;
  /** Folder holding the project's `coverage-thresholds.json`; the working directory by default. */
  root?: string;
}

export declare const COVERAGE_THRESHOLDS: Readonly<Record<'branches' | 'functions' | 'lines' | 'statements', number>>;

export declare const COVERAGE_THRESHOLDS_FILE: 'coverage-thresholds.json';
export declare const COVERAGE_REPORTERS: readonly string[];
export declare const SHARD_COVERAGE_REPORTERS: readonly string[];

/** `coverage-thresholds.json` of `root` when it exists, the 100% preset otherwise; throws on a malformed file. */
export declare function resolveCoverageThresholds(root?: string): Record<'branches' | 'functions' | 'lines' | 'statements', number>;

export declare const COVERAGE_EXCLUDE: readonly string[];

export declare function createVitestConfig(options?: VitestConfigOptions): ViteUserConfig;
