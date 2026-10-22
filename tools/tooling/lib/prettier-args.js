import { parallelWorkers } from './resources.js';

// The experimental CLI is also what tolerates a pattern that matches no file.
export const PRETTIER_TARGETS = [
  './src/**/*.{html,scss,ts,mts,js,mjs,cjs,json}',
  './scripts/**/*.{mjs,js}',
  './tools/**/*.{js,mjs,cjs,json}',
  './*.{ts,mjs}',
];

// --parallel-workers is pinned rather than left to prettier: its default is `cpus().length - 1`,
// and inside a CI container `cpus()` reports the host, not the container's share of it.
const PRETTIER_CLI_ARGS = ['--cache', '--experimental-cli', '--parallel-workers', String(parallelWorkers())];

// Not optionList: it splits values on commas and would break brace globs such as *.{ts,json}.
export function prettierTargets(options, key) {
  const value = options[key];
  if (value === undefined || value === true || value === false) return PRETTIER_TARGETS;
  return (Array.isArray(value) ? value : [value]).map(String);
}

export function prettierArgs(mode, targets) {
  return [`--${mode}`, ...targets, ...PRETTIER_CLI_ARGS];
}

// The experimental CLI splices JSON.stringify(process.env) into its worker source via String#replace,
// so a `$` in any variable corrupts the worker and hangs the run.
export function prettierEnv(env = process.env) {
  return Object.fromEntries(Object.entries(env).map(([name, value]) => [name, value?.replaceAll('$', '$$$$')]));
}
