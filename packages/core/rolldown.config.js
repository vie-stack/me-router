import { defineConfig } from 'rolldown';

// The core as ESM in dist/, one file a module, so an app's bundler keeps only what it imports.
// Syntax for ES2017: the band's JS engine and old watch WebViews run it.
export default defineConfig({
  input: 'src/index.ts',
  platform: 'neutral',
  transform: { target: 'es2017' },
  output: { dir: 'dist', format: 'esm', sourcemap: true, preserveModules: true, preserveModulesRoot: 'src' },
});
