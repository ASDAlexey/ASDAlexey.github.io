import { realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, sep } from 'node:path';

const COMPILER = '@angular-eslint/bundled-angular-compiler';
const NODE_MODULES = `${sep}node_modules${sep}`;

function resolveFrom(fromFile, name) {
  return realpathSync(createRequire(fromFile).resolve(name));
}

function packageDir(entry, name) {
  const marker = `${NODE_MODULES}${name.split('/').join(sep)}${sep}`;
  return entry.slice(0, entry.lastIndexOf(marker) + marker.length - 1);
}

function lockKey(dir) {
  return dir
    .slice(dir.indexOf(NODE_MODULES) + NODE_MODULES.length)
    .split(NODE_MODULES)
    .join('/')
    .split(sep)
    .join('/');
}

/** Groups the template parser, the template plugin and its utils by the compiler copy each one loads. */
export function findAngularCompilerCopies(fromDir) {
  const fromFile = join(fromDir, 'index.js');
  const plugin = resolveFrom(fromFile, '@angular-eslint/eslint-plugin-template');
  const users = {
    '@angular-eslint/template-parser': resolveFrom(fromFile, '@angular-eslint/template-parser'),
    '@angular-eslint/eslint-plugin-template': plugin,
    '@angular-eslint/utils': resolveFrom(plugin, '@angular-eslint/utils'),
  };
  const copies = new Map();

  for (const [name, entry] of Object.entries(users)) {
    const dir = packageDir(resolveFrom(entry, COMPILER), COMPILER);
    copies.set(dir, [...(copies.get(dir) ?? []), name]);
  }

  return copies;
}

// The template rules test parser nodes with `instanceof`, so a second compiler copy turns every
// check false and i18n alone reports each translated element.
export function assertSingleAngularCompiler(fromDir) {
  const copies = findAngularCompilerCopies(fromDir);

  if (copies.size <= 1) {
    return;
  }

  throw new Error(
    [
      `createEslintConfig: the Angular template parser and rules load ${copies.size} copies of ${COMPILER}, so template rules`,
      'report false positives (i18n on every translated element). Copies:',
      ...[...copies].map(([dir, users]) => `  ${lockKey(dir)} (${dir}) <- ${users.join(', ')}`),
      'Drop the nested entries above from the lockfile, delete node_modules and install again. A root @angular-eslint/*',
      'at a version other than the one the template plugin depends on nests them back: align it or remove it.',
    ].join('\n'),
  );
}
