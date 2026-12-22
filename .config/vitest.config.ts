import path from 'node:path';

import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Config lives in .config/; keep paths relative to the repo root.
  root: path.resolve(import.meta.dirname, '..'),
  test: {
    alias: { '~': path.resolve(import.meta.dirname, '../src') },
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
