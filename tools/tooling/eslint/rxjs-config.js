import rxjsX from 'eslint-plugin-rxjs-x';
import { rxjsFinnish } from './base-config.js';

// eslint-plugin-rxjs-x is flat-config only, so it gets its own block next to the base config.
// Scope mirrors the base TypeScript entries: production + spec files, mocks excluded.
export function createRxjsConfig() {
  return [
    {
      files: ['src/**/*.ts'],
      ignores: ['**/*.mock.ts'],
      plugins: { 'rxjs-x': rxjsX },
      rules: {
        'rxjs-x/no-floating-observables': 'error',
        'rxjs-x/no-nested-subscribe': 'error',
        'rxjs-x/no-unbound-methods': 'error',
        'rxjs-x/throw-error': 'error',
        'rxjs-x/no-unsafe-takeuntil': 'error',
        'rxjs-x/ban-observables': 'error',
        'rxjs-x/ban-operators': 'error',
        'rxjs-x/finnish': rxjsFinnish,
        'rxjs-x/no-create': 'error',
        'rxjs-x/no-cyclic-action': ['error', { observable: '[Aa]ction(s|s\\$|\\$)$' }],
        'rxjs-x/no-explicit-generics': 'error',
        'rxjs-x/no-ignored-replay-buffer': 'error',
        'rxjs-x/no-unsafe-catch': 'error',
      },
    },
    { files: ['src/**/spec-utils/**/*.ts'], ignores: ['**/*.spec.ts'], rules: { 'rxjs-x/finnish': 'off' } },
  ];
}
