import angularPlugin from '@angular-eslint/eslint-plugin';
import angularTemplatePlugin from '@angular-eslint/eslint-plugin-template';
import angularTemplateParser from '@angular-eslint/template-parser';
import eslintCommentsPlugin from '@eslint-community/eslint-plugin-eslint-comments';
import js from '@eslint/js';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import importXPlugin from 'eslint-plugin-import-x';
import regexpPlugin from 'eslint-plugin-regexp';
import localRulesModule from './local-rules.cjs';

export const defaultRequireSpecExcludes = [
  '**/*.mock.ts',
  '**/*.interface.ts',
  '**/*.type.ts',
  '**/*.constant.ts',
  '**/*.enum.ts',
  '**/*.module.ts',
  '**/*.html',
  '**/app.routes.ts',
  '**/environments/**',
  '**/index.ts',
  'src/main.ts',
];

export const { cyrillicI18nRestrictedSyntax } = localRulesModule;

// The console methods production code may call without an opt-in; `consoleSinks` extends this per file.
export const allowedConsoleMethods = ['info', 'time', 'timeEnd', 'warn'];

const restrictedSyntax = [
  'error',
  { selector: 'MethodDefinition[accessibility="private"]', message: 'Use # methods instead of private.' },
  { selector: 'PropertyDefinition[accessibility="private"]', message: 'Use # fields instead of private.' },
  {
    selector: "TSTypeReference[typeName.name='Subscription']",
    message: 'Subscription is banned. Use takeUntilDestroyed() or the async pipe.',
  },
  {
    selector: 'PropertyDefinition[value.callee.name=/^inject/][readonly!=true]',
    message: 'Dependencies from inject*(...) must be readonly.',
  },
  {
    // inject-at-top wants injects first, member-ordering wants #private readonly fields first: only a #private inject satisfies both.
    selector: "PropertyDefinition:not([key.type='PrivateIdentifier']):has(CallExpression[callee.name=/^inject($|[A-Z])/])",
    message: 'Keep inject*() in a readonly #private field and expose what the class needs through a separate field.',
  },
  { selector: 'TSAsExpression > TSUnknownKeyword', message: '"as unknown" is banned. Find the proper type.' },
  {
    selector: "Decorator[expression.callee.name='Injectable']:has(Property[key.name='providedIn'][value.value='root'])",
    message: "Since Angular 22, use @Service() instead of @Injectable({ providedIn: 'root' }) for singletons.",
  },
];

const restrictedImports = [
  'error',
  {
    paths: [
      { name: 'rxjs', importNames: ['Subscription'], message: 'Subscription is banned. Use takeUntilDestroyed() or the async pipe.' },
    ],
  },
];

const memberOrdering = [
  'error',
  {
    default: {
      memberTypes: [
        ['#private-readonly-field'],
        'static-field',
        'public-field',
        'protected-field',
        'private-static-field',
        'private-field',
        '#private-field',
        'abstract-field',
        'constructor',
        'public-method',
        'protected-method',
        'private-method',
        '#private-method',
        'abstract-method',
      ],
    },
  },
];

export const rxjsFinnish = [
  'error',
  {
    functions: false,
    methods: false,
    names: { '^(canActivate|canActivateChild|canDeactivate|canLoad|intercept|resolve|validate|actionsSubject|useValue)$': false },
    parameters: true,
    properties: true,
    strict: false,
    types: { '^EventEmitter$': false },
    variables: true,
  },
];

const selectorRules = {
  '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'app', style: 'camelCase' }],
  '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'app', style: 'kebab-case' }],
};

const eslintCommentRules = {
  '@eslint-community/eslint-comments/disable-enable-pair': 'error',
  '@eslint-community/eslint-comments/no-unlimited-disable': 'error',
  '@eslint-community/eslint-comments/no-duplicate-disable': 'error',
  '@eslint-community/eslint-comments/require-description': ['error', { ignore: [] }],
  '@eslint-community/eslint-comments/no-restricted-disable': ['error', '*'],
};

// What the abandoned optimize-regex rewrote; the full regexp recommended set is deliberately not on.
const regexpOptimizeRules = Object.fromEntries(
  [
    'prefer-d',
    'prefer-w',
    'prefer-plus-quantifier',
    'prefer-star-quantifier',
    'prefer-question-quantifier',
    'prefer-range',
    'prefer-character-class',
    'no-useless-non-capturing-group',
    'no-useless-character-class',
    'no-useless-escape',
    'no-dupe-characters-character-class',
    'no-useless-quantifier',
    'no-useless-two-nums-quantifier',
    'no-trivially-nested-quantifier',
  ].map((rule) => [`regexp/${rule}`, 'error']),
);

export const commonTypeScriptRules = {
  '@typescript-eslint/no-deprecated': 'error',
  '@typescript-eslint/ban-ts-comment': ['error', { 'ts-check': false, 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true }],
  'no-warning-comments': ['error', { terms: ['istanbul ignore', 'v8 ignore', 'c8 ignore'], location: 'anywhere' }],
  '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
  '@typescript-eslint/no-non-null-assertion': 'error',
  'padding-line-between-statements': ['error', { blankLine: 'always', prev: '*', next: 'if' }],
  'no-restricted-syntax': restrictedSyntax,
  '@angular-eslint/prefer-inject': 'error',
  '@angular-eslint/no-uncalled-signals': 'error',
  '@angular-eslint/prefer-on-push-component-change-detection': ['error', { allowExplicitOnPush: false }],
  '@angular-eslint/reactive-context-must-read-signal': ['error', { checkResources: true }],
  '@angular-eslint/inject-at-top': ['error', { additionalInjectFunctions: ['inject[A-Z].*'] }],
  '@typescript-eslint/no-empty-function': ['error', { allow: ['methods'] }],
  'dot-notation': 'off',
  '@typescript-eslint/dot-notation': ['error', { allowIndexSignaturePropertyAccess: true }],
  '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true, argsIgnorePattern: '^_' }],
  '@typescript-eslint/no-unused-expressions': 'off',
  'import-x/no-duplicates': ['error', { considerQueryString: true }],
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/no-inferrable-types': 'error',
  '@typescript-eslint/explicit-function-return-type': 'error',
  '@typescript-eslint/explicit-member-accessibility': ['error', { accessibility: 'no-public' }],
  '@typescript-eslint/member-ordering': memberOrdering,
  '@typescript-eslint/max-params': ['error', { max: 2 }],
  '@angular-eslint/use-lifecycle-interface': 'error',
  'no-console': ['error', { allow: [...allowedConsoleMethods] }],
  'local-rules/no-globalthis-console': 'error',
  ...regexpOptimizeRules,
  'no-restricted-imports': restrictedImports,
  'lines-between-class-members': ['error', 'always', { exceptAfterSingleLine: true }],
  'object-shorthand': 'error',
  '@angular-eslint/no-output-on-prefix': 'error',
  '@angular-eslint/no-output-rename': 'error',
  '@angular-eslint/use-pipe-transform-interface': 'error',
  '@angular-eslint/template/no-negated-async': 'off',
  curly: 'error',
  ...selectorRules,
  '@typescript-eslint/prefer-includes': 'error',
  '@typescript-eslint/prefer-optional-chain': 'error',
  '@typescript-eslint/prefer-nullish-coalescing': 'error',
  '@typescript-eslint/sort-type-constituents': 'error',
  eqeqeq: ['error', 'always'],
  ...eslintCommentRules,
  // `d` is the SVG path attribute, the name its geometry goes by in markup and CSS alike.
  'id-length': [
    'error',
    { min: 2, exceptions: ['i', 'j', '_', 'x', 'y', 'z', 'a', 'b', 'd', 'r', 'g', 'h', 's', 'v', 'e', 'm', 'N', 'R'] },
  ],
  'id-denylist': ['error', 'val', 'obj', 'elem', 'tmp', 'temp', 'ret'],
};

const productionTypeScriptRules = {
  'max-lines': ['error', { max: 500, skipBlankLines: true, skipComments: true }],
  'max-lines-per-function': ['error', { max: 50, skipBlankLines: true, skipComments: true }],
  '@angular-eslint/prefer-signals': 'error',
  '@angular-eslint/prefer-output-emitter-ref': 'error',
  '@angular-eslint/prefer-signal-model': 'error',
};

const tsRecommendedEntries = tsPlugin.configs['flat/recommended'];

export const basePlugins = {
  '@typescript-eslint': tsPlugin,
  '@angular-eslint': angularPlugin,
  '@angular-eslint/template': angularTemplatePlugin,
  '@eslint-community/eslint-comments': eslintCommentsPlugin,
  'import-x': importXPlugin,
  regexp: regexpPlugin,
};

export function createBaseConfig(requireSpecExcludes) {
  return [
    // Every TS file, not only src/: a test file no rule block claims must still reach
    // vitest/consistent-test-filename instead of failing in espree.
    { files: ['**/*.{ts,tsx,mts,cts}'], languageOptions: { parser: tsParser } },
    {
      files: ['src/**/*.ts'],
      ignores: ['**/*.spec.ts', '**/*.mock.ts'],
      plugins: basePlugins,
      rules: {
        ...js.configs.recommended.rules,
        ...Object.assign({}, ...tsRecommendedEntries.map((config) => config.rules ?? {})),
        ...commonTypeScriptRules,
        ...productionTypeScriptRules,
        'no-restricted-syntax': ['error', ...restrictedSyntax.slice(1), ...cyrillicI18nRestrictedSyntax.slice(0, 2)],
        'local-rules/no-inject-explicit-type': 'error',
        'local-rules/enforce-filename-suffix': 'error',
        'local-rules/enforce-decorated-filename': 'error',
        'local-rules/no-filter-map': 'error',
        'local-rules/require-spec-file': ['error', { exclude: requireSpecExcludes }],
      },
    },
    {
      files: ['src/**/*.pipe.ts'],
      rules: { '@typescript-eslint/max-params': 'off', 'local-rules/max-params-except-pipe-transform': ['error', { max: 2 }] },
    },
    {
      files: ['src/**/spec-utils/**/*.ts'],
      ignores: ['**/*.spec.ts'],
      rules: {
        '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'as' }],
        '@typescript-eslint/no-explicit-any': 'error',
        '@typescript-eslint/no-unsafe-function-type': 'error',
      },
    },
    {
      files: ['src/**/*.d.ts', 'src/**/*.augmentation.ts'],
      rules: { '@typescript-eslint/no-empty-object-type': ['error', { allowInterfaces: 'with-single-extends' }] },
    },
    {
      files: ['**/*.html'],
      // The document shell is no component template: Angular neither extracts nor translates its i18n attributes.
      ignores: ['src/index.html'],
      languageOptions: { parser: angularTemplateParser },
      plugins: { '@angular-eslint/template': angularTemplatePlugin, '@eslint-community/eslint-comments': eslintCommentsPlugin },
      rules: {
        '@angular-eslint/template/no-duplicate-attributes': 'error',
        '@angular-eslint/template/alt-text': 'error',
        '@angular-eslint/template/banana-in-box': 'error',
        '@angular-eslint/template/button-has-type': 'error',
        '@angular-eslint/template/conditional-complexity': 'error',
        '@angular-eslint/template/eqeqeq': 'error',
        '@angular-eslint/template/i18n': ['error', { checkId: true, checkText: true, checkAttributes: false, checkDuplicateId: true }],
        '@angular-eslint/template/label-has-associated-control': 'error',
        '@angular-eslint/template/no-any': 'error',
        '@angular-eslint/template/no-negated-async': 'error',
        '@angular-eslint/template/no-interpolation-in-attributes': 'error',
        '@angular-eslint/template/prefer-static-string-properties': 'error',
        '@angular-eslint/template/prefer-self-closing-tags': 'error',
        'no-restricted-syntax': ['error', cyrillicI18nRestrictedSyntax[2]],
        'local-rules/no-method-call-in-template': 'error',
        'local-rules/no-uninvoked-signal-in-template': 'error',
        'local-rules/no-callback-mutated-field-in-template': 'error',
        ...eslintCommentRules,
      },
    },
  ];
}
