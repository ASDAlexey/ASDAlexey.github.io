import { createEslintConfig } from './tools/tooling/eslint/index.js';

import strykerConfig from './stryker.config.mjs';

const config = createEslintConfig({
  tsconfigRootDir: import.meta.dirname,
  tsconfig: ['./tsconfig.app.json', './tsconfig.spec.json'],
  vitestRunnerConfig: `${import.meta.dirname}/vitest.config.ts`,
  mutate: strykerConfig.mutate,
  ignores: [
    '**/*.js',
    '**/*.cjs',
    '**/*.mjs',
    // Written by scripts/optimize-project-images.mjs, one entry per screenshot.
    'src/**/*.generated.ts',
    '_legacy/**',
    'content/**',
    'docs/**',
    'scripts/**',
    'seo/**',
    'static/**',
    'tools/github-activity/tests/fixtures/calendar.html',
    'review/**',
    '.lighthouseci/**',
  ],
  // Files without behaviour of their own, and helpers covered through their consumers' specs: the
  // 100% coverage gate guards those, not the existence of a spec file.
  requireSpecExcludes: [
    '**/*.token.ts',
    '**/*.routes.ts',
    '**/*.generated.ts',
    '**/*.server.ts',
    '**/spec-utils/**',
    'src/server.ts',
    'src/test-providers.ts',
    'src/test-setup.ts',
    'src/app/app.config.ts',
    'src/app/shared/data/portfolio.data.ts',
  ],
  consoleSinks: [
    { files: ['src/main.ts'], methods: ['error'], reason: 'A failed bootstrap has no app left to report it; the console is all there is.' },
    { files: ['src/server.ts'], methods: ['log'], reason: 'The Express server announces the port it listens on.' },
  ],
  cyrillicLiteralExceptions: [
    {
      files: ['src/app/core/services/structured-data.service.ts'],
      reason: 'The Cyrillic spelling of the name is structured data for search engines, the same on every locale, not UI copy.',
      selectors: ['Property[key.name="alternateName"] Literal'],
    },
  ],
  i18nExemptTemplates: [
    {
      files: [
        'src/app/features/portfolio/sections/about/pipeline/pipeline.html',
        'src/app/features/portfolio/sections/hero/showcase/showcase.html',
        'src/app/shared/components/konami/konami.html',
      ],
      reason: 'Decorative mock-ups hidden from assistive tech: illustrative source code, CI output and a terminal easter egg.',
    },
  ],
});

export default [
  ...config,
  {
    files: ['src/app/features/portfolio/sections/projects/github-activity/github-activity.spec.ts'],
    rules: { 'vitest-auto-spy/no-compile-components': ['error', { builder: 'inline-resources', ignoreComponents: ['GithubActivity'] }] },
  },
];
