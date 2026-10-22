import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

export function trackedChanges(cwd = process.cwd()) {
  const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8' }).trim();
  const names = execFileSync('git', ['diff', '--name-only', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
  const present = names.filter((name) => existsSync(resolve(root, name)));
  const hashes =
    present.length ?
      execFileSync('git', ['hash-object', '--', ...present], { cwd: root, encoding: 'utf8' })
        .trim()
        .split('\n')
    : [];
  return new Map(names.map((name) => [name, hashes[present.indexOf(name)] ?? null]));
}

// CI must not pass by rewriting the tree: a formatting fix nobody committed fails the run instead.
export function changedSince(before, cwd = process.cwd()) {
  return [...trackedChanges(cwd)].filter(([name, hash]) => before.get(name) !== hash).map(([name]) => name);
}

export function isCheckRun(options, env = process.env) {
  return options.check === true || Boolean(env.CI);
}
