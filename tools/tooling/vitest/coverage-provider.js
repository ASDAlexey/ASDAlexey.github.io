// @vitest/coverage-istanbul minus Angular codegen, wired in by createVitestConfig.
//
// Angular's output carries codegen no spec reaches once templates are blanked: `_Template` / `_Query`
// functions, the class header with its decorator, `input()` / `viewChild()` initializers. Those entries are
// dropped here instead of an ignore comment per component; `extends` clauses and functions passed to a
// field factory are hand-written and stay.
import { readFileSync } from 'node:fs';
import istanbul from '@vitest/coverage-istanbul';
import ts from 'typescript';

const FIELD_FACTORIES = new Set([
  'contentChild',
  'contentChildren',
  'input',
  'model',
  'output',
  'outputFromObservable',
  'viewChild',
  'viewChildren',
]);
const CODEGEN_FUNCTION = /_(ContentQueries|HostBindings|Query|Template)$/;
const ignoredRegionsCache = new Map();

function isFieldFactoryCall(initializer) {
  if (!ts.isCallExpression(initializer)) return false;

  const callee = initializer.expression;

  if (ts.isIdentifier(callee)) return FIELD_FACTORIES.has(callee.text);

  return ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression) && FIELD_FACTORIES.has(callee.expression.text);
}

function ignoredRegions(filePath) {
  const cached = ignoredRegionsCache.get(filePath);
  if (cached) return cached;

  const regions = [];

  try {
    const source = ts.createSourceFile(filePath, readFileSync(filePath, 'utf8'), ts.ScriptTarget.Latest, true);
    const position = (offset) => {
      const { line, character } = source.getLineAndCharacterOfPosition(offset);
      return { line: line + 1, column: character };
    };
    const span = (node) => ({ start: position(node.getStart(source)), end: position(node.getEnd()) });
    const functionsIn = (node) => (ts.isFunctionLike(node) ? [span(node)] : node.getChildren(source).flatMap(functionsIn));
    const ignore = (start, end, kept) => regions.push({ from: position(start).line, to: position(end).line, kept });
    const visit = (node) => {
      if (ts.isClassDeclaration(node)) {
        ignore(node.getStart(source), node.members.pos, (node.heritageClauses ?? []).map(span));
      }
      if (ts.isPropertyDeclaration(node) && node.initializer && isFieldFactoryCall(node.initializer)) {
        ignore(node.initializer.getStart(source), node.initializer.getEnd(), node.initializer.arguments.flatMap(functionsIn));
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  } catch {
    // A path the map carries but the disk does not: it is reported exactly as the provider counted it.
  }

  ignoredRegionsCache.set(filePath, regions);
  return regions;
}

const isBefore = (a, b) => a.line < b.line || (a.line === b.line && a.column < b.column);
const isInside = (point, { start, end }) => !isBefore(point, start) && isBefore(point, end);

function isIgnored(regions, start) {
  return regions.some(({ from, to, kept }) => start.line >= from && start.line <= to && !kept.some((range) => isInside(start, range)));
}

export function dropAngularCodegen(coverageMap) {
  for (const filePath of coverageMap.files()) {
    const { data } = coverageMap.fileCoverageFor(filePath);
    const regions = ignoredRegions(filePath);

    for (const [id, location] of Object.entries(data.statementMap)) {
      if (isIgnored(regions, location.start)) {
        delete data.statementMap[id];
        delete data.s[id];
      }
    }

    for (const [id, branch] of Object.entries(data.branchMap)) {
      if (isIgnored(regions, branch.loc.start)) {
        delete data.branchMap[id];
        delete data.b[id];
      }
    }

    for (const [id, fn] of Object.entries(data.fnMap)) {
      if (isIgnored(regions, fn.decl.start) || CODEGEN_FUNCTION.test(fn.name)) {
        delete data.fnMap[id];
        delete data.f[id];
      }
    }
  }

  return coverageMap;
}

export default {
  startCoverage(options) {
    return istanbul.startCoverage(options);
  },

  takeCoverage(options) {
    return istanbul.takeCoverage(options);
  },

  async getProvider() {
    const provider = await istanbul.getProvider();
    const generateCoverage = provider.generateCoverage.bind(provider);

    provider.generateCoverage = async (context) => dropAngularCodegen(await generateCoverage(context));

    return provider;
  },
};
