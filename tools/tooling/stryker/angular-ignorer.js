import { PluginKind, declareValuePlugin } from '@stryker-mutator/api/plugin';

export const ANGULAR_IGNORER = 'angular';

const STATIC_SIGNAL_CALLS = new Set(['input', 'model', 'output', 'viewChild', 'viewChildren', 'contentChild', 'contentChildren']);

function calleeName(callee) {
  if (callee.type === 'Identifier') return callee.name;
  if (callee.type === 'MemberExpression' && callee.object.type === 'Identifier' && callee.property.name === 'required') {
    return callee.object.name;
  }

  return undefined;
}

// Angular AOT reads these arguments statically; a mutant wraps them in a ternary and the build fails with NG1010.
export const angularIgnorer = {
  shouldIgnore(path) {
    if (path.isDecorator()) return 'Angular compiles decorator metadata statically';
    if (path.isCallExpression() && STATIC_SIGNAL_CALLS.has(calleeName(path.node.callee))) {
      return 'Angular compiles signal input, output and query options statically';
    }

    return undefined;
  },
};

export const strykerPlugins = [declareValuePlugin(PluginKind.Ignore, ANGULAR_IGNORER, angularIgnorer)];
