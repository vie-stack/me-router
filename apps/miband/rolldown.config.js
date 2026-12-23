import { fileURLToPath } from 'node:url';
import { defineConfig } from 'rolldown';

// The band's side of Me Router, written in TypeScript (lib/), with the core and i18next in it,
// built into one ES module that the pages import (src/common/me-router.js, not committed). The
// band's own modules (@system.*) stay imports: the Vela toolkit links them.
export default defineConfig({
  input: 'lib/index.ts',
  platform: 'neutral',
  resolve: { alias: { '@me-router/core': fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)) } },
  external: [/^@system\./],
  // ES2015 for the band's JS engine
  transform: { target: 'es2015' },
  output: { file: 'src/common/me-router.js', format: 'esm', minify: true, banner: '// Built from apps/miband/lib by rolldown: do not edit.' },
});
