import { includeIgnoreFile } from 'eslint/config';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { allowedConsoleMethods, createBaseConfig, defaultRequireSpecExcludes } from './base-config.js';
import localRulesModule from './local-rules.cjs';
import { mutationPlugin } from './mutation-plugin.js';
import { createRxjsConfig } from './rxjs-config.js';
import { createSpecConfigs, specPlugins } from './spec-config.js';
import { assertSingleAngularCompiler } from './utils/angular-compiler-copies.util.js';
import { createCyrillicLiteralExceptionConfig } from './utils/cyrillic-literal-exceptions.util.js';
import { assertNoLoosening, assertNoSourceIgnores } from './utils/strict-config.util.js';

export { mutationPlugin } from './mutation-plugin.js';

export const localRules = localRulesModule;

const CONSOLE_METHODS = new Set([
  'log',
  'error',
  'warn',
  'info',
  'debug',
  'trace',
  'dir',
  'dirxml',
  'table',
  'group',
  'groupCollapsed',
  'groupEnd',
  'clear',
  'count',
  'countReset',
  'assert',
  'profile',
  'profileEnd',
  'time',
  'timeLog',
  'timeEnd',
  'timeStamp',
  'context',
]);
const GLOB_CHARACTERS = /[!*?[\]{}]/;

// A production file that has to call a forbidden console method is listed by exact path with the reason;
// the entry widens `no-console` for those files only, so `console.error` stays an error everywhere else.
export function createConsoleSinkConfigs(sinks = []) {
  for (const { files, methods, reason } of sinks) {
    if (!reason?.trim() || !files?.length || !methods?.length) {
      throw new Error('createEslintConfig: each console sink requires reason, files, and methods');
    }
    if (files.some((file) => GLOB_CHARACTERS.test(file) || !file.endsWith('.ts') || /\.(spec|mock)\.ts$/.test(file))) {
      throw new Error('createEslintConfig: console sinks list exact source .ts paths, no globs and no spec or mock files');
    }
    if (methods.some((method) => !CONSOLE_METHODS.has(method))) {
      throw new Error('createEslintConfig: console sink methods must be console method names');
    }
  }

  return sinks.map(({ files, methods }) => ({
    files,
    rules: { 'no-console': ['error', { allow: [...new Set([...allowedConsoleMethods, ...methods])] }] },
  }));
}

// A template that renders illustrative code or terminal output hidden from assistive tech is not copy
// to translate; it is listed by exact path with the reason, so every other template keeps the i18n rule.
export function createI18nExemptTemplateConfigs(exemptions = []) {
  for (const { files, reason } of exemptions) {
    if (!reason?.trim() || !files?.length || files.some((file) => GLOB_CHARACTERS.test(file) || !file.endsWith('.html'))) {
      throw new Error('createEslintConfig: each i18n-exempt template needs a reason and exact .html paths, no globs');
    }
  }

  return exemptions.map(({ files }) => ({ files, rules: { '@angular-eslint/template/i18n': 'off' } }));
}

// ESLint reads no .gitignore on its own, so `eslint .` walked into ignored scratch checkouts
// and reported every file there as outside the tsconfig.
function createGitignoreConfigs(rootDir) {
  const gitignore = join(rootDir, '.gitignore');

  return existsSync(gitignore) ? [includeIgnoreFile(gitignore, { name: 'tooling/gitignore', gitignoreResolution: true })] : [];
}

export function createEslintConfig(options = {}) {
  assertSingleAngularCompiler(fileURLToPath(new URL('.', import.meta.url)));

  const tsconfigRootDir = options.tsconfigRootDir || process.cwd();
  const parserOptions =
    options.projectService ?
      { projectService: true, tsconfigRootDir }
    : { project: options.tsconfig || ['./tsconfig.json', './tsconfig.spec.json'], tsconfigRootDir };
  const baseConfig = createBaseConfig([...defaultRequireSpecExcludes, ...(options.requireSpecExcludes || [])]);
  const config = [
    {
      ignores: [
        'node_modules/**',
        'dist/**',
        'coverage/**',
        'jscpd-report/**',
        'reports/**',
        // Angular CLI and Stryker caches: nothing to lint, and their bundles carry directives for plugins not installed here.
        '.angular/**',
        '.stryker-tmp/**',
        'out-tsc/**',
        ...(options.ignores || []),
      ],
    },
    ...createGitignoreConfigs(tsconfigRootDir),
    { linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error', reportUnusedInlineConfigs: 'error' } },
    { plugins: { 'local-rules': localRules } },
    ...baseConfig,
    ...createRxjsConfig(),
    // The base src block needs parserOptions; specs and mocks get them inside createSpecConfigs.
    { files: ['src/**/*.ts'], languageOptions: { parserOptions } },
    // Global: the template rules pick the companion .ts program by the preset's parser mode, whatever file they lint.
    { settings: { tooling: { parserOptions } } },
    ...createSpecConfigs({
      plugins: specPlugins,
      parserOptions,
      vitestRunnerConfig: options.vitestRunnerConfig,
      componentSpecDomExceptions: options.componentSpecDomExceptions,
    }),
  ];

  for (const exception of options.cyrillicLiteralExceptions || []) {
    if (!exception.reason || !exception.files?.length || !exception.selectors?.length) {
      throw new Error('createEslintConfig: each Cyrillic literal exception requires reason, files, and selectors');
    }

    config.push(createCyrillicLiteralExceptionConfig(config, exception));
  }

  config.push(...createConsoleSinkConfigs(options.consoleSinks));
  config.push(...createI18nExemptTemplateConfigs(options.i18nExemptTemplates));

  if (options.mutate) {
    config.push({
      files: ['src/**/*.ts'],
      plugins: { mutation: mutationPlugin },
      rules: { 'mutation/survivors': ['error', { mutate: options.mutate }] },
    });
  }

  assertNoSourceIgnores(options.ignores || []);
  assertNoLoosening(config, options.projectOverrides || []);

  return [...config, ...(options.projectOverrides || [])];
}
