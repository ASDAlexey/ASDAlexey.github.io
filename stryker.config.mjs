import { createStrykerConfig } from './tools/tooling/stryker/config.js';

// Bootstrap, test wiring and data with no logic of their own to mutate.
export const MUTATION_EXCLUDE = [
  'src/**/*.generated.ts',
  'src/**/*.server.ts',
  'src/**/spec-utils/**',
  'src/main.ts',
  'src/test-providers.ts',
  'src/test-setup.ts',
  'src/app/app.config.ts',
  'src/app/shared/data/portfolio.data.ts',
];

export const MUTATION_SCOPES = { all: { enabled: true, mutate: ['src/app/**/*.ts'] } };

export default createStrykerConfig({
  vitestConfigFile: 'vitest.stryker.config.ts',
  scopes: MUTATION_SCOPES,
  exclude: MUTATION_EXCLUDE,
  ignorePatterns: [
    '.idea',
    '.husky',
    '.github',
    '.lighthouseci',
    'static',
    'content',
    'jscpd-report',
    '_legacy',
    'review',
    'tasks',
    'tech-debt',
  ],
});
