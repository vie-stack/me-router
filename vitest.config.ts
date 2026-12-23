import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// One run for the repo: the core's tests and the apps' logic tests, from source (the core's
// source too, so no build is needed first).
export default defineConfig({
  resolve: { alias: { '@me-router/core': fileURLToPath(new URL('./packages/core/src/index.ts', import.meta.url)) } },
  test: { include: ['packages/*/src/**/*.test.ts', 'apps/*/src/**/*.test.ts', 'apps/miband/lib/**/*.test.ts'] },
});
