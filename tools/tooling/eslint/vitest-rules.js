import vitest from '@vitest/eslint-plugin';
import autoSpyPlugin from 'vitest-auto-spy/eslint-plugin';

const VITEST_RUNTIME_NAMES = new Set([
  'afterAll',
  'afterEach',
  'assert',
  'assertType',
  'beforeAll',
  'beforeEach',
  'chai',
  'describe',
  'expect',
  'expectTypeOf',
  'it',
  'onTestFailed',
  'onTestFinished',
  'suite',
  'test',
  'vi',
  'vitest',
]);
const TO_THROW_MATCHERS = new Set(['toThrow', 'toThrowError', 'toThrowErrorMatchingSnapshot', 'toThrowErrorMatchingInlineSnapshot']);
const RETRYING_WAITS = new Set(['waitFor', 'waitUntil']);
const LOOPS = new Set(['ForStatement', 'ForInStatement', 'ForOfStatement', 'WhileStatement', 'DoWhileStatement']);

const isFunctionNode = (node) => node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression';
const isMember = (node, object, property) =>
  node.type === 'MemberExpression' && node.object.type === 'Identifier' && node.object.name === object && node.property.name === property;
const isVitestImport = (node) => node.type === 'ImportDeclaration' && node.source.value === 'vitest';
const specifierName = (specifier) => specifier.imported?.name ?? specifier.imported?.value;

const childNodes = (node, visitorKeys) =>
  (visitorKeys[node.type] ?? []).flatMap((key) => [node[key]].flat()).filter((child) => child && typeof child.type === 'string');

const findAll = (root, visitorKeys, match) => {
  const found = [];
  const visit = (node) => {
    if (match(node)) found.push(node);
    childNodes(node, visitorKeys).forEach(visit);
  };
  visit(root);
  return found;
};

// Rule contexts are frozen, so `report` is shadowed on a child object rather than proxied.
const filterReports = (rule, filter) => ({
  ...rule,
  create: (context) =>
    rule.create(
      Object.create(context, {
        report: {
          value: (descriptor) => {
            const next = filter(descriptor, context);

            if (next) context.report(next);
          },
        },
      }),
    ),
});

const withoutFix = (descriptor) => ({ ...descriptor, fix: undefined });

// The autofix turns toHaveBeenCalled() into a bare toHaveBeenCalledWith(), which asserts a call
// with no arguments: a different claim. The report stays, the arguments are written by hand.
const preferCalledWith = (rule) => ({ ...filterReports(rule, withoutFix), meta: { ...rule.meta, fixable: undefined } });

const expectedSubjectText = (statement, sourceCode) => {
  const call = statement?.type === 'ExpressionStatement' ? statement.expression : null;
  const matcher = call?.type === 'CallExpression' && call.callee.type === 'MemberExpression' ? call.callee : null;

  return matcher?.object.type === 'CallExpression' ? sourceCode.getText(matcher.object) : null;
};

// The upstream fix merges the two assertions even when an action sits between them, which drops the
// later assertion's claim. Only neighbouring statements are merged; the rest are reported without a fix.
const preferCalledExactlyOnceWith = (rule) =>
  filterReports(rule, (descriptor, { sourceCode }) => {
    const statement = descriptor.node.parent?.parent?.parent;
    const body = statement?.parent?.body;
    const index = Array.isArray(body) ? body.indexOf(statement) : -1;
    const subject = expectedSubjectText(statement, sourceCode);
    const adjacent = index > 0 && subject !== null && expectedSubjectText(body[index - 1], sourceCode) === subject;

    return adjacent ? descriptor : withoutFix(descriptor);
  });

const enclosingFunction = (node) => {
  let current = node.parent;

  while (current && !isFunctionNode(current) && current.type !== 'FunctionDeclaration') current = current.parent;

  return current ?? null;
};

// `const settled = expect(p).rejects…; answer(); await settled;` is deferred on purpose: the upstream
// fix awaited it on the spot and the test hung. Deferred assertions are reported without a fix.
const validExpect = (rule) =>
  filterReports(rule, (descriptor, context) => {
    const { node } = descriptor;

    if (descriptor.messageId !== 'asyncMustBeAwaited' && descriptor.messageId !== 'promisesWithAsyncAssertionsMustBeAwaited') {
      return descriptor;
    }

    const parent = node.parent;
    const deferred =
      (parent?.type === 'VariableDeclarator' && parent.init === node) || (parent?.type === 'AssignmentExpression' && parent.right === node);

    if (deferred) return withoutFix(descriptor);

    return {
      ...descriptor,
      fix: (fixer) => {
        const fn = enclosingFunction(node);

        if (!fn) return null;

        const target = fn.parent?.type === 'Property' && fn.type === 'FunctionExpression' ? fn.parent : fn;
        const asyncFix = fn.async ? [] : [fixer.insertTextBefore(target, 'async ')];
        const alwaysAwait = context.options[0]?.alwaysAwait === true;

        if (alwaysAwait && parent?.type === 'ReturnStatement') {
          return [...asyncFix, fixer.replaceText(parent, context.sourceCode.getText(parent).replace('return', 'await'))];
        }

        return [...asyncFix, fixer.insertTextBefore(node, 'await ')];
      },
    };
  });

const isExpectAssertion = (node) =>
  node.type === 'CallExpression' &&
  ((node.callee.type === 'Identifier' && node.callee.name === 'expect') || isMember(node.callee, 'expect', 'soft'));

const isRetryingWaitCallback = (node) =>
  isFunctionNode(node) &&
  node.parent?.type === 'CallExpression' &&
  node.parent.arguments[0] === node &&
  RETRYING_WAITS.has(node.parent.callee.property?.name) &&
  node.parent.callee.object?.name === 'vi';

const countsTowardsAssertions = (expectCall, testFunction) => {
  for (let current = expectCall.parent; current && current !== testFunction; current = current.parent) {
    if (LOOPS.has(current.type)) return true;
    if (isRetryingWaitCallback(current)) return false;
    if (isFunctionNode(current) || current.type === 'FunctionDeclaration') return true;
  }

  return false;
};

// Upstream counts `expect.any()` inside a callback and an `expect` retried by vi.waitFor as assertions
// whose number `expect.assertions(n)` must state; neither has a fixed count, so neither is reported.
const preferExpectAssertions = (rule) =>
  filterReports(rule, (descriptor, { sourceCode }) => {
    const testFunction = descriptor.messageId === 'haveExpectAssertions' ? descriptor.node.arguments?.[1] : undefined;

    if (!testFunction || !isFunctionNode(testFunction)) return descriptor;

    const counted = findAll(testFunction.body, sourceCode.visitorKeys, isExpectAssertion).some((call) =>
      countsTowardsAssertions(call, testFunction),
    );

    return counted ? descriptor : null;
  });

const hasTypedParameters = (fn) =>
  isFunctionNode(fn) && fn.params.every((param) => (param.type === 'AssignmentPattern' ? param.left : param).typeAnnotation);

// `vi.fn((ids: string[]): void => …)` already fixes the mock type through its implementation.
const requireMockTypeParameters = (rule) =>
  filterReports(rule, (descriptor) => {
    const call = descriptor.node.parent?.parent;
    const implementation = call?.type === 'CallExpression' ? call.arguments[0] : undefined;

    return implementation && hasTypedParameters(implementation) ? null : descriptor;
  });

const matcherChainThrows = (expectCall) => {
  for (let current = expectCall; current.parent?.type === 'MemberExpression' && current.parent.object === current;) {
    if (TO_THROW_MATCHERS.has(current.parent.property.name)) return true;
    current =
      current.parent.parent?.type === 'CallExpression' && current.parent.parent.callee === current.parent ?
        current.parent.parent
      : current.parent;
  }

  return false;
};

// Upstream exempts `expect(a.b)` but not `expect(a?.b)`: the optional chain wraps the member.
const unboundMethod = (rule) => ({
  ...rule,
  create: (context) => {
    const selectors = rule.create(context);
    const memberExpression = selectors.MemberExpression;

    if (!memberExpression) return selectors;

    return {
      ...selectors,
      MemberExpression: (node) => {
        const chain = node.parent?.type === 'ChainExpression' ? node.parent : null;
        const expectCall = chain?.parent;
        const inExpect =
          expectCall?.type === 'CallExpression' &&
          expectCall.callee.type === 'Identifier' &&
          expectCall.callee.name === 'expect' &&
          expectCall.arguments[0] === chain &&
          !matcherChainThrows(expectCall);

        if (!inExpect) memberExpression(node);
      },
    };
  },
});

const typeOnlyRuntimeImportFix = (fixer, declaration, sourceCode) => {
  if (declaration.importKind === 'type') {
    const typeKeyword = sourceCode.getFirstToken(declaration, 1);

    return [
      fixer.removeRange([sourceCode.getFirstToken(declaration).range[1], typeKeyword.range[1]]),
      ...declaration.specifiers
        .filter((specifier) => !VITEST_RUNTIME_NAMES.has(specifierName(specifier)))
        .map((specifier) => fixer.insertTextBefore(specifier, 'type ')),
    ];
  }

  return declaration.specifiers
    .filter((specifier) => specifier.importKind === 'type' && VITEST_RUNTIME_NAMES.has(specifierName(specifier)))
    .map((specifier) => fixer.removeRange([specifier.range[0], specifier.imported.range[0]]));
};

// Upstream appends the missing globals to whatever vitest import comes last, `import type` included,
// and a type-only `describe` both fails TS1361 and hides the file from every other vitest rule.
const preferImportingVitestGlobals = (rule) => ({
  ...rule,
  meta: {
    ...rule.meta,
    messages: {
      ...rule.meta.messages,
      runtimeImportedAsType: "'{{name}}' is a runtime value: a type-only import leaves every vitest rule blind to this file.",
    },
  },
  create: (context) => {
    const { sourceCode } = context;
    const vitestImports = () => sourceCode.ast.body.filter(isVitestImport);
    const selectors = filterReports(rule, (descriptor) => {
      const imports = vitestImports();
      const target = imports.at(-1);

      const named = (declaration) =>
        declaration.specifiers.length > 0 && declaration.specifiers.every((specifier) => specifier.type === 'ImportSpecifier');

      if (target?.importKind !== 'type' || !named(target)) return descriptor;

      const valueImport = imports.find((declaration) => declaration.importKind !== 'type' && named(declaration));
      const name = descriptor.data?.name;

      return {
        ...descriptor,
        fix: (fixer) =>
          valueImport ?
            fixer.insertTextAfter(valueImport.specifiers.at(-1), `, ${name}`)
          : [...typeOnlyRuntimeImportFix(fixer, target, sourceCode), fixer.insertTextAfter(target.specifiers.at(-1), `, ${name}`)],
      };
    }).create(context);
    const upstreamImport = selectors.ImportDeclaration;

    return {
      ...selectors,
      ImportDeclaration: (node) => {
        upstreamImport?.(node);

        if (!isVitestImport(node)) return;

        const runtime = node.specifiers.find(
          (specifier) =>
            specifier.type === 'ImportSpecifier' &&
            VITEST_RUNTIME_NAMES.has(specifierName(specifier)) &&
            (node.importKind === 'type' || specifier.importKind === 'type'),
        );

        if (runtime) {
          context.report({
            node: runtime,
            messageId: 'runtimeImportedAsType',
            data: { name: specifierName(runtime) },
            fix: (fixer) => typeOnlyRuntimeImportFix(fixer, node, sourceCode),
          });
        }
      },
    };
  },
});

const PATCHED_RULES = {
  'prefer-called-exactly-once-with': preferCalledExactlyOnceWith,
  'prefer-called-with': preferCalledWith,
  'prefer-expect-assertions': preferExpectAssertions,
  'prefer-importing-vitest-globals': preferImportingVitestGlobals,
  'require-mock-type-parameters': requireMockTypeParameters,
  'unbound-method': unboundMethod,
  'valid-expect': validExpect,
};

export const vitestPlugin = {
  ...vitest,
  rules: {
    ...vitest.rules,
    ...Object.fromEntries(Object.entries(PATCHED_RULES).map(([name, patch]) => [name, patch(vitest.rules[name])])),
  },
};

// Every rule of @vitest/eslint-plugin is either configured below or excluded here with a reason;
// eslint.spec.ts fails when a plugin bump brings a rule that is neither.
export const excludedVitestRules = {
  'no-hooks': 'TestBed setup and the vitest-auto-spy helpers live in hooks by design',
  'no-importing-vitest-globals': 'contradicts prefer-importing-vitest-globals, which is enabled',
  'padding-around-after-all-blocks': 'subset of padding-around-all, would report the same line twice',
  'padding-around-after-each-blocks': 'subset of padding-around-all, would report the same line twice',
  'padding-around-before-all-blocks': 'subset of padding-around-all, would report the same line twice',
  'padding-around-before-each-blocks': 'subset of padding-around-all, would report the same line twice',
  'padding-around-describe-blocks': 'subset of padding-around-all, would report the same line twice',
  'padding-around-expect-groups': 'subset of padding-around-all, would report the same line twice',
  'padding-around-test-blocks': 'subset of padding-around-all, would report the same line twice',
  'prefer-called-times': 'contradicts prefer-called-once, which is enabled',
  'prefer-import-in-mock': 'its fix yields TS2769 on a partial factory, curable only by a cast the preset forbids',
  'prefer-lowercase-title': 'its fix lowercases acronyms: HTTP becomes hTTP',
  'prefer-mock-return-shorthand': 'its fix turns a lazy read into a snapshot taken at mock creation',
  'prefer-spy-on': 'pushes vi.spyOn, which the preset bans in favour of vitest-auto-spy',
  'prefer-strict-boolean-matchers': 'its fix turns toBeTruthy on a DebugElement into toBe(true), which always fails',
  'prefer-to-be-falsy': 'rewrites the exact toBe(false) into the looser toBeFalsy',
  'prefer-to-be-truthy': 'rewrites the exact toBe(true) into the looser toBeTruthy',
  'require-test-timeout': 'the runner testTimeout governs; a literal per test only duplicates it',
};

// Beyond `expect`: rxjs marbles, vitest-auto-spy stream / request helpers, HttpTestingController.
const ASSERT_FUNCTION_NAMES = ['expect*', 'assert*', 'verify*', '**.expectOne', '**.expectNone', '**.verify'];

// Hook-registering vitest-auto-spy helpers, plus matchers and trackers from /setup and
// /angular/matchers that the library list does not cover.
const HOOK_REGISTERING_HELPERS = [
  ...autoSpyPlugin.hookRegisteringHelpers,
  'registerDirectiveMatchers',
  'registerFocusMatchers',
  'registerResourceMatchers',
  'registerSignalMatchers',
  'trackStrayListeners',
  'trackStrayTimers',
];

const VAGUE_TITLE_WORDS = [
  'correct',
  'correctly',
  'proper',
  'properly',
  'appropriate',
  'appropriately',
  'successfully',
  'fine',
  'work',
  'works',
  'working',
];

const FAKE_TIMERS_MESSAGE = 'Use setupFakeTimers() from vitest-auto-spy/setup: it restores real timers after every test.';

export const vitestSpecRules = {
  'vitest/consistent-each-for': ['error', { describe: 'each', it: 'each', suite: 'each', test: 'each' }],
  'vitest/consistent-test-filename': [
    'error',
    { pattern: String.raw`.*\.spec\.ts$`, allTestPattern: String.raw`.*\.(test|spec)\.[cm]?[jt]sx?$` },
  ],
  'vitest/consistent-test-it': ['error', { fn: 'it', withinDescribe: 'it' }],
  'vitest/consistent-vitest-vi': ['error', { fn: 'vi' }],
  'vitest/expect-expect': ['error', { assertFunctionNames: ASSERT_FUNCTION_NAMES, additionalTestBlockFunctions: [] }],
  'vitest/hoisted-apis-on-top': 'error',
  'vitest/max-expects': ['error', { max: 5 }],
  'vitest/max-nested-describe': ['error', { max: 2 }],
  'vitest/no-alias-methods': 'error',
  'vitest/no-commented-out-tests': 'error',
  'vitest/no-conditional-expect': ['error', { expectAssertions: false }],
  'vitest/no-conditional-in-test': 'error',
  'vitest/no-conditional-tests': 'error',
  'vitest/no-disabled-tests': 'error',
  'vitest/no-done-callback': 'error',
  'vitest/no-duplicate-hooks': 'error',
  'vitest/no-focused-tests': 'error',
  'vitest/no-identical-title': 'error',
  'vitest/no-import-node-test': 'error',
  'vitest/no-interpolation-in-snapshots': 'error',
  'vitest/no-large-snapshots': ['error', { maxSize: 50, inlineMaxSize: 10 }],
  'vitest/no-mocks-import': 'error',
  'vitest/no-restricted-matchers': [
    'error',
    {
      toBeDefined: 'Passes for any value but undefined: assert the value itself.',
      'not.toBeUndefined': 'Passes for any value but undefined: assert the value itself.',
      'resolves.toBeDefined': 'Passes for any value but undefined: assert the value itself.',
    },
  ],
  'vitest/no-restricted-vi-methods': [
    'error',
    {
      useFakeTimers: FAKE_TIMERS_MESSAGE,
      useRealTimers: FAKE_TIMERS_MESSAGE,
      setSystemTime: 'Use mockSystemTime() or withSystemTime() from vitest-auto-spy/setup: both put the clock back.',
    },
  ],
  'vitest/no-standalone-expect': ['error', { additionalTestBlockFunctions: [] }],
  'vitest/no-test-prefixes': 'error',
  'vitest/no-test-return-statement': 'error',
  'vitest/no-unneeded-async-expect-function': 'error',
  'vitest/padding-around-all': 'error',
  'vitest/prefer-called-exactly-once-with': 'error',
  'vitest/prefer-called-once': 'error',
  'vitest/prefer-called-with': 'error',
  'vitest/prefer-comparison-matcher': 'error',
  'vitest/prefer-describe-function-title': 'error',
  'vitest/prefer-each': 'error',
  'vitest/prefer-equality-matcher': 'error',
  'vitest/prefer-expect-assertions': [
    'error',
    { onlyFunctionsWithExpectInCallback: true, onlyFunctionsWithExpectInLoop: true, disallowHasAssertions: true },
  ],
  'vitest/prefer-expect-resolves': 'error',
  'vitest/prefer-expect-type-of': 'error',
  'vitest/prefer-hooks-in-order': 'error',
  'vitest/prefer-hooks-on-top': 'error',
  'vitest/prefer-importing-vitest-globals': 'error',
  'vitest/prefer-mock-promise-shorthand': 'error',
  'vitest/prefer-snapshot-hint': ['error', 'always'],
  'vitest/prefer-strict-equal': 'error',
  'vitest/prefer-to-be': 'error',
  'vitest/prefer-to-be-object': 'error',
  'vitest/prefer-to-contain': 'error',
  'vitest/prefer-to-have-been-called-times': 'error',
  'vitest/prefer-to-have-length': 'error',
  'vitest/prefer-todo': 'error',
  'vitest/prefer-vi-mocked': 'error',
  'vitest/require-awaited-expect-poll': 'error',
  'vitest/require-hook': ['error', { allowedFunctionCalls: HOOK_REGISTERING_HELPERS }],
  'vitest/require-local-test-context-for-concurrent-snapshots': 'error',
  'vitest/require-mock-type-parameters': ['error', { checkImportFunctions: true }],
  'vitest/require-to-throw-message': 'error',
  'vitest/require-top-level-describe': ['error', { maxNumberOfTopLevelDescribes: 1 }],
  'vitest/unbound-method': 'error',
  'vitest/valid-describe-callback': 'error',
  'vitest/valid-expect': ['error', { alwaysAwait: true }],
  'vitest/valid-expect-in-promise': 'error',
  'vitest/valid-title': [
    'error',
    {
      disallowedWords: VAGUE_TITLE_WORDS,
      mustNotMatch: { it: [String.raw`^should\b`, 'State the behaviour in the present tense: "returns X", not "should return X".'] },
    },
  ],
  'vitest/warn-todo': 'error',
};
