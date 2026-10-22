import { fileURLToPath } from 'node:url';

import { createVitestConfig } from './tools/tooling/vitest/config.js';

const resolvePath = (relative: string): string => fileURLToPath(new URL(relative, import.meta.url));

// Mirrors tsconfig `paths`: a coverage shard loads the files no spec reached through Vite directly,
// and Vite does not read tsconfig aliases.
const alias = [
  { find: /^@app\//, replacement: `${resolvePath('./src/app')}/` },
  { find: /^@core\//, replacement: `${resolvePath('./src/app/core')}/` },
  { find: /^@shared\//, replacement: `${resolvePath('./src/app/shared')}/` },
];

export default createVitestConfig({ alias });
