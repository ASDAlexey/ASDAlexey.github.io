import js from '@eslint/js';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import autoSpyPlugin from 'vitest-auto-spy/eslint-plugin';
import { basePlugins, commonTypeScriptRules } from './base-config.js';
import localRulesModule from './local-rules.cjs';
import { vitestPlugin, vitestSpecRules } from './vitest-rules.js';

export const DEFAULT_SPEC_FILES = ['**/*.spec.ts'];
export const DEFAULT_SPEC_HELPER_FILES = ['**/*.mock.ts'];
const ANY_TEST_FILE = ['**/*.{spec,test}.{ts,tsx,mts,cts,js,jsx,mjs,cjs}'];
const GLOB_CHARACTERS = /[!*?[\]{}]/;

// Specs and mocks outside src/ match no base block, so they bring the plugins themselves.
export const specPlugins = { ...basePlugins, 'local-rules': localRulesModule };

const strictTypeCheckedRules = Object.assign({}, ...tsPlugin.configs['flat/strict-type-checked'].map((config) => config.rules ?? {}));

const restrictedTestProperties = [
  'error',
  {
    object: 'vi',
    property: 'spyOn',
    message:
      'vi.spyOn is banned. Use vitest-auto-spy: injectSpy/provideAutoSpy from vitest-auto-spy/angular, createSpyFromClass/createMock from vitest-auto-spy.',
  },
  { object: 'describe', property: 'skip', message: 'Do not commit skipped tests (describe.skip)' },
  { object: 'it', property: 'skip', message: 'Do not commit skipped tests (it.skip)' },
  { object: 'test', property: 'skip', message: 'Do not commit skipped tests (test.skip)' },
];

const realTimerMessage = 'Real timers make a spec slow and flaky. Use setupFakeTimers() and advanceTimers() from vitest-auto-spy/setup.';

export const specTypeScriptRules = {
  ...js.configs.recommended.rules,
  ...strictTypeCheckedRules,
  ...commonTypeScriptRules,
  '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
  '@typescript-eslint/no-misused-promises': ['error', { checksConditionals: { flagUnions: 'all' } }],
  // A TestBed host component is a decorated class without members.
  '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
  // `expect(() => service.voidMethod()).toThrow(...)` is the idiom, not a confused void.
  '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
  'no-console': 'error',
  'no-restricted-properties': restrictedTestProperties,
  'no-restricted-globals': ['error', { name: 'setTimeout', message: realTimerMessage }, { name: 'setInterval', message: realTimerMessage }],
  'local-rules/no-inject-explicit-type': 'error',
  'local-rules/no-provide-auto-spy-directive': 'error',
  'local-rules/no-object-define-property-in-specs': 'error',
  'local-rules/no-unasserted-console-spy': 'error',
  'local-rules/enforce-filename-suffix': 'error',
};

export function createAutoSpyRules(vitestRunnerConfig) {
  return {
    ...Object.fromEntries(Object.keys(autoSpyPlugin.rules).map((rule) => [`vitest-auto-spy/${rule}`, 'error'])),
    'vitest-auto-spy/no-real-component-provider': ['error', { childInjectors: true }],
    'vitest-auto-spy/prefer-create-spy-from-class': ['error', { minRunnerFns: 1 }],
    'vitest-auto-spy/no-structural-double': ['error', { minRunnerFns: 1 }],
    // The Angular unit-test builder inlines templateUrl / styleUrls.
    'vitest-auto-spy/no-compile-components': ['error', { builder: 'inline-resources' }],
    ...(vitestRunnerConfig && {
      'vitest-auto-spy/no-redundant-mock-reset': [
        'error',
        { configFile: vitestRunnerConfig, ...(clearedInsideFactory(vitestRunnerConfig) && { configFlags: { clearMocks: true } }) },
      ],
    }),
  };
}

// The rule reads the config as text and cannot see the clearMocks: true createVitestConfig sets; configFlags
// keeps it narrowed to runs that load the file, and a clearMocks the file writes itself stays authoritative.
function clearedInsideFactory(configFile) {
  try {
    const text = readFileSync(resolve(configFile), 'utf8');
    return text.includes('createVitestConfig(') && !/\bclearMocks\b/.test(text);
  } catch {
    return false;
  }
}

const isExactSpec = (file) => typeof file === 'string' && file.endsWith('.spec.ts') && !GLOB_CHARACTERS.test(file.replace(/^\*\*\//, ''));

// Markup is never asserted in a component spec (the rule itself tells one by the @Component next to it); a file that
// has to read its own DOM is listed by exact path, optionally under a leading `**/`, with the reason.
export function createComponentSpecDomConfigs(exceptions = []) {
  for (const { files, reason } of exceptions) {
    if (!reason?.trim() || !files?.length || !files.every(isExactSpec)) {
      throw new Error('componentSpecDomExceptions: each exception needs a reason and exact *.spec.ts paths, no globs');
    }
  }

  return [
    { files: DEFAULT_SPEC_FILES, rules: { 'local-rules/no-dom-query-in-component-spec': 'error' } },
    ...exceptions.map(({ files }) => ({ files, rules: { 'local-rules/no-dom-query-in-component-spec': 'off' } })),
  ];
}

// `plugins` adds what the caller has not registered for these files yet (see `specPlugins`).
export function createSpecConfigs(options = {}) {
  const specFiles = options.specFiles ?? DEFAULT_SPEC_FILES;
  const helperFiles = options.helperFiles ?? DEFAULT_SPEC_HELPER_FILES;

  return [
    {
      files: [...specFiles, ...helperFiles],
      plugins: { ...options.plugins },
      ...(options.parserOptions && { languageOptions: { parserOptions: options.parserOptions } }),
      rules: specTypeScriptRules,
    },
    {
      files: specFiles,
      plugins: { vitest: vitestPlugin, 'vitest-auto-spy': autoSpyPlugin },
      settings: { vitest: { typecheck: true } },
      rules: {
        ...vitestSpecRules,
        // vitest/unbound-method extends it with the expect() and vi.mocked() exemptions.
        '@typescript-eslint/unbound-method': 'off',
        ...createAutoSpyRules(options.vitestRunnerConfig),
      },
    },
    {
      files: ANY_TEST_FILE,
      plugins: { vitest: vitestPlugin },
      rules: { 'vitest/consistent-test-filename': vitestSpecRules['vitest/consistent-test-filename'] },
    },
    ...createComponentSpecDomConfigs(options.componentSpecDomExceptions),
  ];
}
