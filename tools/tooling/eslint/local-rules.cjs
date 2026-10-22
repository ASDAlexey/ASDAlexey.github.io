'use strict';
const { ESLintUtils } = require('@typescript-eslint/utils');
const { ensureTemplateParser } = require('@angular-eslint/utils');
const tsParser = require('@typescript-eslint/parser');
const fs = require('fs');
const path = require('path');
const minimatchPackage = require('minimatch');
const { CYRILLIC_LITERAL_MESSAGE } = require('./cyrillic.constants.cjs');
const minimatch = minimatchPackage.minimatch || minimatchPackage;

const cyrillicI18nRestrictedSyntax = [
  {
    selector: 'Literal[value=/[\\u0400-\\u04FF]/]:not(TaggedTemplateExpression[tag.name="$localize"] Literal)',
    message: CYRILLIC_LITERAL_MESSAGE,
  },
  {
    selector:
      'TemplateLiteral[expressions.length=0]:not(TaggedTemplateExpression > TemplateLiteral)[quasis.0.value.raw=/[\\u0400-\\u04FF]/]',
    message: 'Hardcoded Cyrillic in a template literal: wrap the string in $localize.',
  },
  {
    selector: 'TextAttribute[value=/[\\u0400-\\u04FF]/]:not([i18n])',
    message: 'Hardcoded Cyrillic in a template attribute: add an Angular i18n-* attribute.',
  },
];

let ts = null;

try {
  ts = require('typescript');
} catch {
  ts = null;
}

const noInjectExplicitType = ESLintUtils.RuleCreator(() => '')({
  name: 'no-inject-explicit-type',
  meta: {
    type: 'problem',
    docs: { description: 'Disallow explicit type annotations on inject() for private class fields', recommended: 'error' },
    schema: [],
    messages: { forbidden: 'Do not specify type explicitly when using inject() for private class fields.' },
  },
  defaultOptions: [],
  create(context) {
    return {
      PropertyDefinition(node) {
        if (!node.key || node.key.type !== 'PrivateIdentifier') return;
        if (!node.value || node.value.type !== 'CallExpression') return;
        if (node.value.callee.type === 'Identifier' && node.value.callee.name === 'inject' && node.typeAnnotation) {
          context.report({ node, messageId: 'forbidden' });
        }
      },
    };
  },
});

const noFilterMap = ESLintUtils.RuleCreator(() => '')({
  name: 'no-filter-map',
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow chaining filter() and map() on arrays. Use reduce() instead for better performance with single iteration.',
      recommended: 'error',
    },
    schema: [],
    messages: { useReduce: 'Use reduce() instead of a filter().map() or map().filter() chain to iterate the array once.' },
    fixable: 'code',
  },
  defaultOptions: [],
  create(context) {
    return {
      CallExpression(node) {
        const method =
          node.callee?.type === 'MemberExpression' && node.callee.property?.type === 'Identifier' ? node.callee.property.name : null;
        if (method !== 'map' && method !== 'filter') return;
        if (node.parent?.type === 'ArrowFunctionExpression' || node.parent?.type === 'FunctionExpression') return;
        const previous = node.callee.object;
        const previousMethod =
          (
            previous?.type === 'CallExpression' &&
            previous.callee?.type === 'MemberExpression' &&
            previous.callee.property?.type === 'Identifier'
          ) ?
            previous.callee.property.name
          : null;
        if ((method === 'map' && previousMethod === 'filter') || (method === 'filter' && previousMethod === 'map')) {
          context.report({ node, messageId: 'useReduce' });
        }
      },
    };
  },
});

const requireSpecFile = ESLintUtils.RuleCreator(() => '')({
  name: 'require-spec-file',
  meta: {
    type: 'problem',
    docs: { description: 'Require a sibling .spec.ts file for every source file, except excluded patterns', recommended: 'error' },
    schema: [
      {
        type: 'object',
        properties: {
          exclude: { type: 'array', items: { type: 'string' }, description: 'Glob patterns of files that do not require a spec file' },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      missingSpec: 'The file has no spec "{{specName}}". Write the spec or add a pattern to the local-rules/require-spec-file excludes.',
    },
  },
  defaultOptions: [{ exclude: [] }],
  create(context) {
    const excludePatterns = (context.options[0] || {}).exclude || [];
    return {
      Program(node) {
        const filePath = context.filename ?? context.getFilename();
        if (!filePath.endsWith('.ts') || filePath.endsWith('.spec.ts') || filePath.endsWith('.d.ts')) return;
        const relativePath = path
          .relative(context.cwd ?? process.cwd(), filePath)
          .split(path.sep)
          .join('/');
        if (excludePatterns.some((pattern) => minimatch(relativePath, pattern, { dot: true }))) return;
        const specPath = filePath.replace(/\.ts$/, '.spec.ts');
        if (fs.existsSync(specPath)) return;
        context.report({
          node,
          loc: { start: { line: 1, column: 0 }, end: { line: 1, column: 1 } },
          messageId: 'missingSpec',
          data: { specName: path.basename(specPath) },
        });
      },
    };
  },
});

const noProvideAutoSpyDirective = ESLintUtils.RuleCreator(() => '')({
  name: 'no-provide-auto-spy-directive',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow using provideAutoSpy() with Angular Directives and Components. Only Services should be used with provideAutoSpy().',
      recommended: 'error',
    },
    schema: [
      {
        type: 'object',
        properties: {
          allowedClasses: {
            type: 'array',
            items: { type: 'string' },
            description: 'List of class names that are allowed to be used with provideAutoSpy() even if detected as directives/components',
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      forbidden:
        'Directives and Components cannot be used with provideAutoSpy(). Use imports in TestBed.configureTestingModule or remove from providers. Services should be provided via provideAutoSpy().',
      falsePositive:
        'Class "{{className}}" was detected as having @Directive or @Component decorators, but it may be a false positive. If this is a valid Service or Angular injection token (e.g., ActivatedRoute, Router, etc.), add it to "allowedClasses" in eslint.config.mjs or remove it from providers if not used by the component.',
    },
  },
  defaultOptions: [{ allowedClasses: [] }],
  create(context) {
    const parserServices = ESLintUtils.getParserServices(context);
    const checker = parserServices.program.getTypeChecker();
    const allowedClasses = new Set((context.options[0] || {}).allowedClasses || []);
    const defaultAllowedClasses = new Set([
      'ActivatedRoute',
      'Router',
      'ActivatedRouteSnapshot',
      'RouterState',
      'RouterStateSnapshot',
      'UrlSegmentGroup',
      'UrlTree',
      'Route',
    ]);

    function isDirectiveOrComponentClass(declaration) {
      if (!ts || !ts.isClassDeclaration(declaration)) return false;
      const hasCompiledDefinition = declaration.members.some(
        (member) =>
          ts.isPropertyDeclaration(member) &&
          ts.isIdentifier(member.name) &&
          (member.name.text === 'ɵdir' || member.name.text === 'ɵcmp') &&
          (ts.getModifiers(member) || []).some((modifier) => modifier.kind === ts.SyntaxKind.StaticKeyword),
      );
      if (hasCompiledDefinition) return true;
      return (ts.getDecorators(declaration) || []).some((decorator) => {
        const expression = ts.isCallExpression(decorator.expression) ? decorator.expression.expression : decorator.expression;
        const name = ts.isPropertyAccessExpression(expression) ? expression.name : expression;
        return ts.isIdentifier(name) && (name.text === 'Directive' || name.text === 'Component');
      });
    }

    function hasDirectiveOrComponentDecorator(node) {
      const tsNode = parserServices.esTreeNodeToTSNodeMap.get(node);
      if (!tsNode) return false;
      const symbol = checker.getTypeAtLocation(tsNode).getSymbol();
      return (symbol?.getDeclarations() || []).some(isDirectiveOrComponentClass);
    }

    return {
      CallExpression(node) {
        if (node.callee.type !== 'Identifier' || node.callee.name !== 'provideAutoSpy') return;
        const firstArg = node.arguments[0];
        if (!firstArg || firstArg.type !== 'Identifier') return;
        if (allowedClasses.has(firstArg.name) || defaultAllowedClasses.has(firstArg.name)) return;
        if (hasDirectiveOrComponentDecorator(firstArg)) context.report({ node: firstArg, messageId: 'forbidden' });
      },
    };
  },
});

// Under parserOptions.project a parse through typescript-estree crashes the typed rules' no-deprecated
// (getLocalModuleSpecifier), so only projectService shares the program; project mode keeps its own.
function getSharedProgram(tsFilePath, parserOptions) {
  const result = tsParser.parseForESLint(fs.readFileSync(tsFilePath, 'utf8'), {
    ...parserOptions,
    ecmaVersion: 'latest',
    sourceType: 'module',
    filePath: tsFilePath,
  });
  return result.services?.program ?? null;
}

const ownProgramCache = new Map();

function getOwnProgram(tsFilePath) {
  const configPath = ts.findConfigFile(path.dirname(tsFilePath), ts.sys.fileExists, 'tsconfig.json');
  if (!configPath) return null;
  if (!ownProgramCache.has(configPath)) {
    const config = ts.readConfigFile(configPath, ts.sys.readFile);
    const parsed = config.error ? null : ts.parseJsonConfigFileContent(config.config, ts.sys, path.dirname(configPath));
    ownProgramCache.set(configPath, parsed && ts.createProgram(parsed.fileNames, parsed.options));
  }
  return ownProgramCache.get(configPath);
}

function getProgramForCompanionFile(tsFilePath, parserOptions) {
  if (!fs.existsSync(tsFilePath)) return null;
  return parserOptions.projectService ? getSharedProgram(tsFilePath, parserOptions) : getOwnProgram(tsFilePath);
}

function getComponentTypeInfo(htmlFilePath, settings) {
  if (!ts) return null;
  const tsFilePath = htmlFilePath.replace(/\.html$/, '.ts');
  const parserOptions = settings?.tooling?.parserOptions ?? { projectService: true, tsconfigRootDir: process.cwd() };
  let program;
  try {
    program = getProgramForCompanionFile(tsFilePath, parserOptions);
  } catch (error) {
    warnCompanionProgramFailed(tsFilePath, error);
    return null;
  }
  const sourceFile = program?.getSourceFile(tsFilePath);
  if (!sourceFile) return null;
  let classNode = null;
  sourceFile.forEachChild((node) => {
    if (!classNode && ts.isClassDeclaration(node) && node.name) classNode = node;
  });
  if (!classNode) return null;
  const checker = program.getTypeChecker();
  const classSymbol = checker.getSymbolAtLocation(classNode.name);
  return classSymbol ? { checker, instanceType: checker.getDeclaredTypeOfSymbol(classSymbol) } : null;
}

// Keyed by the SourceCode all rules of one lint pass share, so the three template rules parse the companion once.
const typeInfoBySource = new WeakMap();

function resolveComponentTypeInfo(context) {
  if (!typeInfoBySource.has(context.sourceCode)) {
    typeInfoBySource.set(context.sourceCode, getComponentTypeInfo(context.filename, context.settings));
  }
  return typeInfoBySource.get(context.sourceCode);
}

let companionProgramWarned = false;

// A silent failure would turn the template rules off unnoticed.
function warnCompanionProgramFailed(tsFilePath, error) {
  if (companionProgramWarned) return;
  companionProgramWarned = true;
  console.warn(
    `local-rules: could not get the TypeScript program for ${tsFilePath}; the template rules are off for it. ` +
      `Check that the file belongs to the project createEslintConfig was given. ${error}`,
  );
}

function isComponentMethod(typeInfo, memberName) {
  const symbol = typeInfo.instanceType.getProperty(memberName);
  return Boolean(symbol?.declarations?.some((declaration) => ts.isMethodDeclaration(declaration) || ts.isMethodSignature(declaration)));
}

function isInsideBoundEvent(node) {
  let current = node.parent;
  while (current) {
    if (current.type === 'BoundEvent') return true;
    current = current.parent;
  }
  return false;
}

const noMethodCallInTemplate = ESLintUtils.RuleCreator(() => '')({
  name: 'no-method-call-in-template',
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow calling component methods in templates; only signals, computed(), inputs and pipes are allowed',
      recommended: 'error',
    },
    schema: [],
    messages: { forbidden: 'Method calls are banned in templates. Use a signal, computed() or a pipe instead of calling "{{name}}()".' },
  },
  defaultOptions: [],
  create(context) {
    ensureTemplateParser(context);
    const sourceCode = context.sourceCode;
    const resolveTypeInfo = () => resolveComponentTypeInfo(context);
    return {
      'Call[receiver.name!="$any"]'(node) {
        const receiver = node.receiver;
        if (!receiver || typeof receiver.name !== 'string') return;
        const owner = receiver.receiver;
        if (!owner || (owner.type !== 'ImplicitReceiver' && owner.type !== 'ThisReceiver')) return;
        if (isInsideBoundEvent(node)) return;
        const info = resolveTypeInfo();
        if (!info || !isComponentMethod(info, receiver.name)) return;
        context.report({
          loc: { start: sourceCode.getLocFromIndex(node.sourceSpan.start), end: sourceCode.getLocFromIndex(node.sourceSpan.end) },
          messageId: 'forbidden',
          data: { name: receiver.name },
        });
      },
    };
  },
});

const SIGNAL_TYPE_NAMES = new Set(['InputSignal', 'InputSignalWithTransform', 'ModelSignal', 'Signal', 'WritableSignal']);
const SIGNAL_METHOD_NAMES = new Set(['asReadonly', 'set', 'update']);
const TEMPLATE_LOCAL_TYPES = new Set(['LetDeclaration', 'Reference', 'Variable']);
const TRANSPARENT_TEMPLATE_EXPRESSIONS = new Set(['NonNullAssert', 'ParenthesizedExpression']);
const DOM_ONLY_BINDING = /^\[(attr|class|style)\./;
const TWO_WAY_BINDING = /^(\[\(|bindon-)/;

function isAngularSignalSymbol(symbol) {
  return Boolean(
    symbol &&
    SIGNAL_TYPE_NAMES.has(symbol.getName()) &&
    symbol.declarations?.some((declaration) => declaration.getSourceFile().fileName.includes('@angular/core')),
  );
}

function isSignalType(type) {
  if (type.isUnion()) return type.types.some(isSignalType);
  return isAngularSignalSymbol(type.aliasSymbol) || isAngularSignalSymbol(type.getSymbol());
}

function collectTemplateLocals(root) {
  const names = new Set();
  const visited = new WeakSet();
  const visit = (value) => {
    if (!value || typeof value !== 'object' || visited.has(value)) return;
    visited.add(value);
    if (TEMPLATE_LOCAL_TYPES.has(value.constructor.name) && typeof value.name === 'string') names.add(value.name);
    for (const [key, child] of Object.entries(value)) {
      if (key !== 'parent') visit(child);
    }
  };
  visit(root);
  return names;
}

// `[input]="sig"` may hand a signal to a Signal-typed input; strict templates and
// the interpolatedSignalNotInvoked diagnostic judge that case.
function isSignalPassedOn(node, sourceText) {
  let current = node;
  let parent = node.parent;
  while (TRANSPARENT_TEMPLATE_EXPRESSIONS.has(parent.type) || (parent.type === 'Conditional' && parent.condition !== current)) {
    current = parent;
    parent = parent.parent;
  }
  if (parent.type === 'Call' || parent.type === 'SafeCall') return parent.args.includes(current);
  if (parent.type === 'LiteralArray' || parent.type === 'LiteralMap') return true;
  if (parent.type !== 'ASTWithSource') return false;
  const owner = parent.parent;
  const bindingSource = owner.sourceSpan ? sourceText.slice(owner.sourceSpan.start.offset) : '';
  if (owner.type === 'LetDeclaration' || TWO_WAY_BINDING.test(bindingSource)) return true;
  return owner.type === 'BoundAttribute' && !DOM_ONLY_BINDING.test(bindingSource);
}

const noUninvokedSignalInTemplate = ESLintUtils.RuleCreator(() => '')({
  name: 'no-uninvoked-signal-in-template',
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow reading a component signal in a template without calling it, e.g. `!isOpen` or `{{ count }}`',
      recommended: 'error',
    },
    schema: [],
    messages: {
      uninvoked: '"{{name}}" is a signal: read it as {{name}}(). Without the call the template sees the function, not its value.',
    },
  },
  defaultOptions: [],
  create(context) {
    ensureTemplateParser(context);
    const sourceCode = context.sourceCode;
    let templateLocals;
    const resolveTypeInfo = () => resolveComponentTypeInfo(context);
    const typeOfExpression = (node, info) => {
      if (node.type === 'Call' || node.type === 'SafeCall') {
        const signature = typeOfExpression(node.receiver, info)?.getNonNullableType().getCallSignatures()[0];
        return signature ? signature.getReturnType() : null;
      }
      if (node.type !== 'PropertyRead' && node.type !== 'SafePropertyRead') return null;
      const receiver = node.receiver;
      if (receiver.type === 'ImplicitReceiver' && templateLocals.has(node.name)) return null;
      const isComponentMember = receiver.type === 'ImplicitReceiver' || receiver.type === 'ThisReceiver';
      const ownerType = isComponentMember ? info.instanceType : typeOfExpression(receiver, info);
      const member = ownerType?.getNonNullableType().getProperty(node.name);
      return member ? info.checker.getTypeOfSymbol(member) : null;
    };
    const check = (node) => {
      const parent = node.parent;
      const isCalled = (parent.type === 'Call' || parent.type === 'SafeCall') && parent.receiver === node;
      const isSignalMethod =
        (parent.type === 'PropertyRead' || parent.type === 'SafePropertyRead') &&
        parent.receiver === node &&
        SIGNAL_METHOD_NAMES.has(parent.name);
      if (isCalled || isSignalMethod) return;
      const info = resolveTypeInfo();
      if (!info) return;
      templateLocals ??= collectTemplateLocals(sourceCode.ast);
      const type = typeOfExpression(node, info);
      if (!type || !isSignalType(type) || isSignalPassedOn(node, sourceCode.text)) return;
      context.report({
        loc: { start: sourceCode.getLocFromIndex(node.sourceSpan.start), end: sourceCode.getLocFromIndex(node.sourceSpan.end) },
        messageId: 'uninvoked',
        data: { name: node.name },
      });
    };
    return { PropertyRead: check, SafePropertyRead: check };
  },
});

// Callbacks these run synchronously inside the caller, so a write there is as visible as the caller's own.
const SYNCHRONOUS_CALLBACK_CALLEES = new Set([
  'every',
  'filter',
  'find',
  'findIndex',
  'findLast',
  'findLastIndex',
  'flatMap',
  'forEach',
  'map',
  'reduce',
  'some',
  'sort',
  'untracked',
  'update',
]);
const callbackAssignedFieldsCache = new WeakMap();

function calleeName(call) {
  const callee = call.expression;
  if (ts.isPropertyAccessExpression(callee)) return callee.name.text;
  return ts.isIdentifier(callee) ? callee.text : '';
}

function thisMemberName(node) {
  return ts.isPropertyAccessExpression(node) && node.expression.kind === ts.SyntaxKind.ThisKeyword ? node.name.text : null;
}

function mutatedMemberName(node) {
  if (ts.isBinaryExpression(node)) {
    const isAssignment =
      node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && node.operatorToken.kind <= ts.SyntaxKind.LastAssignment;
    return isAssignment ? thisMemberName(node.left) : null;
  }
  const isIncrement =
    (ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) &&
    (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken);
  return isIncrement ? thisMemberName(node.operand) : null;
}

function callbackAssignedFields(classNode) {
  let names = callbackAssignedFieldsCache.get(classNode);
  if (names) return names;
  names = new Set();
  const visit = (node, inCallback) => {
    const isCallback =
      (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) &&
      ts.isCallExpression(node.parent) &&
      node.parent.arguments.includes(node) &&
      !SYNCHRONOUS_CALLBACK_CALLEES.has(calleeName(node.parent));
    const nowInCallback = inCallback || isCallback;
    const mutated = nowInCallback ? mutatedMemberName(node) : null;
    if (mutated) names.add(mutated);
    ts.forEachChild(node, (child) => visit(child, nowInCallback));
  };
  visit(classNode, false);
  callbackAssignedFieldsCache.set(classNode, names);
  return names;
}

function isPlainMutableField(declaration) {
  if (!ts.isPropertyDeclaration(declaration) || (ts.getDecorators(declaration) || []).length) return false;
  return !(ts.getModifiers(declaration) || []).some(
    (modifier) => modifier.kind === ts.SyntaxKind.ReadonlyKeyword || modifier.kind === ts.SyntaxKind.StaticKeyword,
  );
}

const noCallbackMutatedFieldInTemplate = ESLintUtils.RuleCreator(() => '')({
  name: 'no-callback-mutated-field-in-template',
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow template reads of a plain field that a subscription, effect, timer or promise callback reassigns',
      recommended: 'error',
    },
    schema: [],
    messages: {
      mutatedInCallback:
        '"{{name}}" is a plain field reassigned inside a callback: a zoneless template does not re-render on that write. Make it a signal.',
    },
  },
  defaultOptions: [],
  create(context) {
    ensureTemplateParser(context);
    const sourceCode = context.sourceCode;
    let templateLocals;
    return {
      PropertyRead(node) {
        if (node.receiver.type !== 'ImplicitReceiver') return;
        const typeInfo = resolveComponentTypeInfo(context);
        if (!typeInfo) return;
        templateLocals ??= collectTemplateLocals(sourceCode.ast);
        if (templateLocals.has(node.name)) return;
        const declaration = typeInfo.instanceType.getProperty(node.name)?.valueDeclaration;
        if (!declaration || !isPlainMutableField(declaration) || !callbackAssignedFields(declaration.parent).has(node.name)) return;
        context.report({
          loc: { start: sourceCode.getLocFromIndex(node.sourceSpan.start), end: sourceCode.getLocFromIndex(node.sourceSpan.end) },
          messageId: 'mutatedInCallback',
          data: { name: node.name },
        });
      },
    };
  },
});

const FILENAME_SUFFIX_BLOCKLIST = [
  ['utils', 'util'],
  ['consts', 'constant'],
  ['constants', 'constant'],
  ['const', 'constant'],
  ['types', 'type'],
  ['mocks', 'mock'],
  ['helpers', 'helper'],
  ['until', 'util'],
  ['emun', 'enum'],
  ['directice', 'directive'],
  ['quard', 'guard'],
];

const enforceFilenameSuffix = ESLintUtils.RuleCreator(() => '')({
  name: 'enforce-filename-suffix',
  meta: {
    type: 'suggestion',
    docs: { description: 'Disallow non-canonical or misspelled filename type-suffixes (e.g. .utils/.consts/.quard)', recommended: 'error' },
    schema: [],
    messages: {
      blocked: "Filename segment '.{{bad}}.' is not allowed; rename it to '.{{good}}.' to follow the project suffix convention.",
    },
  },
  defaultOptions: [],
  create(context) {
    const base = path.basename(context.filename ?? context.getFilename());
    return {
      Program(node) {
        for (const [bad, good] of FILENAME_SUFFIX_BLOCKLIST) {
          if (base.includes(`.${bad}.`)) {
            context.report({ node, messageId: 'blocked', data: { bad, good } });
            break;
          }
        }
      },
    };
  },
});

// Components and directives follow the Angular 20+ style guide here and carry no filename suffix.
const DECORATED_FILE_RULES = {
  Pipe: { suffixes: ['.pipe.ts'], expectation: "ending '.pipe.ts'" },
  Service: { segments: ['service', 'store', 'client'], expectation: 'with a .service/.store/.client suffix' },
  Injectable: { segments: ['service', 'store', 'client'], expectation: 'with a .service/.store/.client suffix' },
};

function filenameSatisfies(base, ruleConfig) {
  return ruleConfig.suffixes ?
      ruleConfig.suffixes.some((suffix) => base.endsWith(suffix))
    : ruleConfig.segments.some((segment) => base.includes(`.${segment}.`));
}

const enforceDecoratedFilename = ESLintUtils.RuleCreator(() => '')({
  name: 'enforce-decorated-filename',
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Require a class decorated with @Pipe/@Service/@Injectable to live in a correctly-suffixed file',
      recommended: 'error',
    },
    schema: [],
    messages: { mismatch: "A class decorated with @{{decorator}} must live in a file named {{expectation}} (found '{{filename}}')." },
  },
  defaultOptions: [],
  create(context) {
    const filename = context.filename ?? context.getFilename();
    const base = path.basename(filename);
    if (base.endsWith('.spec.ts') || base.endsWith('.mock.ts') || base.endsWith('.d.ts') || filename.includes('/spec-utils/')) return {};
    return {
      ClassDeclaration(node) {
        for (const decorator of node.decorators || []) {
          const expression = decorator.expression;
          const name =
            expression?.type === 'CallExpression' && expression.callee.type === 'Identifier' ? expression.callee.name
            : expression?.type === 'Identifier' ? expression.name
            : null;
          const ruleConfig = name && DECORATED_FILE_RULES[name];
          if (ruleConfig && !filenameSatisfies(base, ruleConfig)) {
            context.report({
              node: decorator,
              messageId: 'mismatch',
              data: { decorator: name, expectation: ruleConfig.expectation, filename: base },
            });
          }
        }
      },
    };
  },
});

const READONLY_MOCK_UTIL_MODULE = 'vitest-auto-spy/angular';
const CONSOLE_SPY_MODULE = 'vitest-auto-spy/console';

function resolveMockShape(descriptor, sourceCode) {
  if (!descriptor || descriptor.type !== 'ObjectExpression') return null;
  const props = new Map();
  for (const prop of descriptor.properties) {
    if (prop.type !== 'Property' || prop.computed || prop.method || prop.key.type !== 'Identifier') return null;
    props.set(prop.key.name, prop);
  }
  const knownKeys = new Set(['configurable', 'get', 'set', 'value', 'writable']);
  if ([...props.keys()].some((key) => !knownKeys.has(key))) return null;
  if (props.has('value')) {
    if (props.has('get') || props.has('set')) return null;
    return { util: 'mockValueProp', args: [sourceCode.getText(props.get('value').value)] };
  }
  if (props.has('set') || !props.has('get')) return null;
  const getValue = props.get('get').value;
  if (!['Identifier', 'ArrowFunctionExpression', 'FunctionExpression'].includes(getValue.type)) return null;
  return { util: 'mockReadonlyPropGetter', args: [sourceCode.getText(getValue)] };
}

// Mirrors the importOrder groups of the Prettier preset.
function importRank(source) {
  if (/^@app\//.test(source)) return 1;
  if (/^@core\//.test(source)) return 2;
  if (/^@shared\//.test(source)) return 3;
  if (/^[./]/.test(source)) return 4;
  return 0;
}

function buildImportFix(fixer, sourceCode, utilName) {
  const imports = sourceCode.ast.body.filter((node) => node.type === 'ImportDeclaration');
  const importNode = imports.find((node) => node.source.value === READONLY_MOCK_UTIL_MODULE);
  if (importNode) {
    const named = importNode.specifiers.filter((specifier) => specifier.type === 'ImportSpecifier');
    if (named.some((specifier) => specifier.imported.name === utilName) || named.length === 0) return null;
    return fixer.insertTextAfter(named[named.length - 1], `, ${utilName}`);
  }
  const statement = `import { ${utilName} } from '${READONLY_MOCK_UTIL_MODULE}';`;
  if (imports.length === 0) return fixer.insertTextBefore(sourceCode.ast.body[0] ?? sourceCode.ast, `${statement}\n`);
  let anchor = null;
  const targetRank = importRank(READONLY_MOCK_UTIL_MODULE);
  for (const node of imports) if (importRank(node.source.value) <= targetRank) anchor = node;
  if (!anchor) return fixer.insertTextBefore(imports[0], `${statement}\n\n`);
  return fixer.insertTextAfter(anchor, importRank(anchor.source.value) === targetRank ? `\n${statement}` : `\n\n${statement}`);
}

// Components carry no filename suffix here, so a component spec is told by the @Component of the file it tests.
function isComponentSpec(filename) {
  const source = filename.replace(/\.spec\.ts$/, '.ts');
  return source !== filename && fs.existsSync(source) && /@Component\s*\(/.test(fs.readFileSync(source, 'utf8'));
}

const DEBUG_QUERY_METHODS = new Set(['query', 'queryAll']);
const DOM_QUERY_METHODS = new Set(['querySelector', 'querySelectorAll']);
const DOM_TEXT_PROPERTIES = new Set(['innerText', 'textContent']);

function memberName(node) {
  return node.type === 'MemberExpression' && !node.computed && node.property.type === 'Identifier' ? node.property.name : null;
}

function isNamedReference(node, name) {
  return (node.type === 'Identifier' && node.name === name) || memberName(node) === name;
}

function isByCall(node, kind) {
  return node?.type === 'CallExpression' && memberName(node.callee) === kind && isNamedReference(node.callee.object, 'By');
}

const noDomQueryInComponentSpec = ESLintUtils.RuleCreator(() => '')({
  name: 'no-dom-query-in-component-spec',
  meta: {
    type: 'suggestion',
    docs: { description: 'Disallow querying and reading rendered markup in component specs', recommended: 'error' },
    schema: [],
    messages: {
      domQuery:
        'Component templates are not tested: {{what}} reads rendered markup. Move the logic into a computed(), a pipe or a pure function and test that.',
    },
  },
  defaultOptions: [],
  create(context) {
    if (!isComponentSpec(context.filename)) return {};
    const report = (node, what) => context.report({ node, messageId: 'domQuery', data: { what } });
    // A local `const host = fixture.nativeElement;` (or `debugElement`) is still that same
    // reference under a new name — track it so a rename can't silently defeat the checks below.
    const nativeElementAliases = new Set();
    const debugElementAliases = new Set();
    const resolvesTo = (node, name, aliases) => isNamedReference(node, name) || (node.type === 'Identifier' && aliases.has(node.name));

    return {
      VariableDeclarator(node) {
        if (node.id.type !== 'Identifier' || !node.init) return;
        if (resolvesTo(node.init, 'nativeElement', nativeElementAliases)) {
          nativeElementAliases.add(node.id.name);
        } else if (resolvesTo(node.init, 'debugElement', debugElementAliases)) {
          debugElementAliases.add(node.id.name);
        }
      },
      CallExpression(node) {
        const method = memberName(node.callee);
        if (!method) return;
        if (method === 'css' && isNamedReference(node.callee.object, 'By')) {
          report(node, 'By.css()');
        } else if (
          DEBUG_QUERY_METHODS.has(method) &&
          resolvesTo(node.callee.object, 'debugElement', debugElementAliases) &&
          !isByCall(node.arguments[0], 'directive') &&
          !isByCall(node.arguments[0], 'css')
        ) {
          report(node, `debugElement.${method}()`);
        } else if (DOM_QUERY_METHODS.has(method) && resolvesTo(node.callee.object, 'nativeElement', nativeElementAliases)) {
          report(node, `nativeElement.${method}()`);
        }
      },
      MemberExpression(node) {
        const property = memberName(node);
        if (!DOM_TEXT_PROPERTIES.has(property)) return;
        const owner = node.object.type === 'ChainExpression' ? node.object.expression : node.object;
        const isQueried = owner.type === 'CallExpression' && DOM_QUERY_METHODS.has(memberName(owner.callee));
        if (isQueried || resolvesTo(owner, 'nativeElement', nativeElementAliases)) report(node, `.${property}`);
      },
    };
  },
});

const noObjectDefinePropertyInSpecs = ESLintUtils.RuleCreator(() => '')({
  name: 'no-object-define-property-in-specs',
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow Object.defineProperty in specs; use the vitest-auto-spy mock*Prop helpers instead',
      recommended: 'error',
    },
    fixable: 'code',
    schema: [],
    messages: {
      forbidden:
        'Object.defineProperty is banned in specs: it leaves the patched property behind. Use the helpers from "{{module}}" (mockReadonlyProp / mockReadonlyPropGetter / mockAccessorsProp / mockValueProp), which restore themselves.',
    },
  },
  defaultOptions: [],
  create(context) {
    const sourceCode = context.sourceCode;
    return {
      CallExpression(node) {
        if (
          node.callee.type !== 'MemberExpression' ||
          node.callee.object.type !== 'Identifier' ||
          node.callee.object.name !== 'Object' ||
          node.callee.property.type !== 'Identifier' ||
          node.callee.property.name !== 'defineProperty'
        )
          return;
        const [objectArg, propArg, descriptor] = node.arguments;
        const report = { node, messageId: 'forbidden', data: { module: READONLY_MOCK_UTIL_MODULE } };
        const shape = objectArg && propArg && descriptor ? resolveMockShape(descriptor, sourceCode) : null;
        if (shape) {
          report.fix = (fixer) => {
            const args = [sourceCode.getText(objectArg), sourceCode.getText(propArg), ...shape.args].join(', ');
            const fixes = [fixer.replaceText(node, `${shape.util}(${args})`)];
            const importFix = buildImportFix(fixer, sourceCode, shape.util);
            if (importFix) fixes.push(importFix);
            return fixes;
          };
        }
        context.report(report);
      },
    };
  },
});

function countParameters(node) {
  return node.params.length > 0 && node.params[0].type === 'Identifier' && node.params[0].name === 'this' ?
      node.params.length - 1
    : node.params.length;
}

function hasPipeDecorator(classNode) {
  return (classNode.decorators || []).some((decorator) => {
    const expression = decorator.expression;
    return (
      (expression?.type === 'CallExpression' && expression.callee.type === 'Identifier' && expression.callee.name === 'Pipe') ||
      (expression?.type === 'Identifier' && expression.name === 'Pipe')
    );
  });
}

function isPipeTransformMethod(node) {
  const method = node.parent;
  if (
    !method ||
    method.type !== 'MethodDefinition' ||
    method.kind !== 'method' ||
    method.key?.type !== 'Identifier' ||
    method.key.name !== 'transform'
  )
    return false;
  const classNode = method.parent?.parent;
  return Boolean(classNode && ['ClassDeclaration', 'ClassExpression'].includes(classNode.type) && hasPipeDecorator(classNode));
}

const maxParamsExceptPipeTransform = ESLintUtils.RuleCreator(() => '')({
  name: 'max-params-except-pipe-transform',
  meta: {
    type: 'suggestion',
    docs: {
      description:
        "Enforce a max-params limit (like @typescript-eslint/max-params) but exempt the transform() method of an @Pipe class, whose args are positional template arguments and can't be objectified without breaking pure-pipe memoization.",
      recommended: 'error',
    },
    schema: [
      {
        oneOf: [
          { type: 'integer', minimum: 0 },
          { type: 'object', properties: { max: { type: 'integer', minimum: 0 } }, additionalProperties: false },
        ],
      },
    ],
    messages: {
      tooManyParams:
        'Too many parameters ({{count}}, max {{max}}). Use one destructured object parameter; only the transform() method of a pipe is exempt.',
    },
  },
  defaultOptions: [{ max: 2 }],
  create(context) {
    const option = context.options[0];
    const max =
      typeof option === 'number' ? option
      : typeof option?.max === 'number' ? option.max
      : 2;
    const check = (node) => {
      const count = countParameters(node);
      if (count > max && !isPipeTransformMethod(node)) context.report({ node, messageId: 'tooManyParams', data: { count, max } });
    };
    return { FunctionDeclaration: check, FunctionExpression: check, ArrowFunctionExpression: check };
  },
});

const noGlobalThisConsole = ESLintUtils.RuleCreator(() => '')({
  name: 'no-globalthis-console',
  meta: {
    type: 'problem',
    docs: { description: 'Disallow reaching the console through globalThis', recommended: 'error' },
    schema: [],
    messages: {
      globalThisConsole:
        'globalThis.console hides the call from no-console. Call the console method directly; a file that has to log more gets a consoleSinks entry in createEslintConfig.',
    },
  },
  defaultOptions: [],
  create(context) {
    return {
      MemberExpression(node) {
        if (node.object.type !== 'Identifier' || node.object.name !== 'globalThis') return;
        const isConsole =
          (node.property.type === 'Identifier' && !node.computed && node.property.name === 'console') ||
          (node.property.type === 'Literal' && node.property.value === 'console');
        if (isConsole) {
          context.report({ node, messageId: 'globalThisConsole' });
        }
      },
    };
  },
});

const CONSOLE_SPY_NAME_PATTERN = /^console\w+Spy$/;
const SPY_CLEANUP_METHODS = new Set(['mockClear', 'mockReset', 'mockRestore']);
const CONSOLE_SPY_BY_METHOD = { info: 'consoleInfoSpy', warn: 'consoleWarnSpy', error: 'consoleErrorSpy' };

function isCleanupOnlyUsage(identifier) {
  const member = identifier.parent;
  return (
    member?.type === 'MemberExpression' &&
    member.object === identifier &&
    member.property?.type === 'Identifier' &&
    SPY_CLEANUP_METHODS.has(member.property.name) &&
    member.parent?.type === 'CallExpression' &&
    member.parent.callee === member
  );
}

const noUnassertedConsoleSpy = ESLintUtils.RuleCreator(() => '')({
  name: 'no-unasserted-console-spy',
  meta: {
    type: 'problem',
    docs: { description: 'Disallow console spies that are never asserted', recommended: 'error' },
    schema: [],
    messages: {
      unasserted:
        '"{{name}}" is imported but only used for {{cleanupMethods}}: nothing is ever asserted on it. Drop the import and the cleanup calls, or add expect({{name}}).',
      consoleSpyOn:
        'vi.spyOn(console, ...) is banned: a second patch over the same method silently wins or loses by import order. Use {{spyName}} from "{{module}}" and assert expect({{spyName}}).toHaveBeenCalled().',
    },
  },
  defaultOptions: [],
  create(context) {
    const sourceCode = context.sourceCode;
    return {
      CallExpression(node) {
        const callee = node.callee;
        const isConsoleSpyOn =
          callee.type === 'MemberExpression' &&
          callee.object.type === 'Identifier' &&
          callee.object.name === 'vi' &&
          callee.property.type === 'Identifier' &&
          callee.property.name === 'spyOn' &&
          node.arguments[0]?.type === 'Identifier' &&
          node.arguments[0].name === 'console';
        if (!isConsoleSpyOn) return;
        const methodArg = node.arguments[1];
        const methodName = methodArg?.type === 'Literal' ? methodArg.value : undefined;
        context.report({
          node,
          messageId: 'consoleSpyOn',
          data: {
            spyName: CONSOLE_SPY_BY_METHOD[methodName] ?? 'consoleInfoSpy/consoleWarnSpy/consoleErrorSpy',
            module: CONSOLE_SPY_MODULE,
          },
        });
      },
      ImportDeclaration(node) {
        if (node.source.value !== CONSOLE_SPY_MODULE) return;
        for (const specifier of node.specifiers) {
          if (specifier.type !== 'ImportSpecifier') continue;
          const importedName = specifier.imported.type === 'Identifier' ? specifier.imported.name : specifier.imported.value;
          if (!CONSOLE_SPY_NAME_PATTERN.test(importedName)) continue;
          const variable = sourceCode.getDeclaredVariables(specifier)[0];
          if (!variable) continue;
          const usages = variable.references.filter((reference) => reference.identifier !== specifier.local);
          if (!usages.some((reference) => !isCleanupOnlyUsage(reference.identifier))) {
            context.report({
              node: specifier,
              messageId: 'unasserted',
              data: { name: specifier.local.name, cleanupMethods: [...SPY_CLEANUP_METHODS].join('/') },
            });
          }
        }
      },
    };
  },
});

module.exports = {
  cyrillicI18nRestrictedSyntax,
  rules: {
    'enforce-filename-suffix': enforceFilenameSuffix,
    'enforce-decorated-filename': enforceDecoratedFilename,
    'no-inject-explicit-type': noInjectExplicitType,
    'no-provide-auto-spy-directive': noProvideAutoSpyDirective,
    'no-filter-map': noFilterMap,
    'require-spec-file': requireSpecFile,
    'no-method-call-in-template': noMethodCallInTemplate,
    'no-uninvoked-signal-in-template': noUninvokedSignalInTemplate,
    'no-callback-mutated-field-in-template': noCallbackMutatedFieldInTemplate,
    'no-object-define-property-in-specs': noObjectDefinePropertyInSpecs,
    'no-dom-query-in-component-spec': noDomQueryInComponentSpec,
    'max-params-except-pipe-transform': maxParamsExceptPipeTransform,
    'no-globalthis-console': noGlobalThisConsole,
    'no-unasserted-console-spy': noUnassertedConsoleSpy,
  },
};
