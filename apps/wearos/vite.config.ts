import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const stack = (path: string) => here(`../../vendor/stack/packages/${path}`);

// Solid 2 JSX compiled for the renderer (universal mode), as vie-stack/stack's examples do.
const universalJsx = {
  name: 'solid-universal-jsx',
  enforce: 'pre' as const,
  transform: {
    filter: { id: /\.[jt]sx$/ },
    async handler(code: string, id: string) {
      const { transformAsync } = await import('@solidjs/compiler');
      const out = await transformAsync(code, {
        filename: id,
        moduleName: '@js-stack/renderer/solid',
        generate: 'universal',
        sourceMap: true,
      });
      return { code: out.code, map: out.map };
    },
  },
};

// @js-stack/renderer and @vie-stack/focus are not on npm yet: they come from the vendor/stack
// submodule (vie-stack/stack) and run from source, so there is no build step before `pnpm dev`.
// The core runs from source too. solid-js is this app's one copy, also for the renderer's binding.
export default defineConfig({
  // relative: the build runs from Capacitor's WebView and from any folder
  base: './',
  oxc: { jsx: 'preserve' },
  plugins: [universalJsx],
  build: { target: 'chrome80', sourcemap: false },
  resolve: {
    alias: [
      { find: /^@js-stack\/renderer$/, replacement: stack('renderer/src/index.ts') },
      { find: /^@js-stack\/renderer\/solid$/, replacement: stack('renderer/src/solid.ts') },
      { find: /^@js-stack\/renderer\/(.+)$/, replacement: stack('renderer/src/$1.ts') },
      { find: /^@vie-stack\/focus$/, replacement: stack('focus/src/index.ts') },
      { find: /^@vie-stack\/focus\/(.+)$/, replacement: stack('focus/src/$1.ts') },
      { find: /^@me-router\/core$/, replacement: here('../../packages/core/src/index.ts') },
    ],
    dedupe: ['solid-js', '@solidjs/signals', '@solidjs/universal'],
  },
  server: { port: 5210, host: true },
});
