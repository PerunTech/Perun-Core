import { fileURLToPath } from 'node:url';
import { configDefaults, defineConfig } from 'vitest/config';
import { jsxInJs } from './build/plugins.mjs';

const forms = 'test/elements/form/GenericForm/**/*.test.js';

// Workers inherit it, so only the first file to load happy-dom, React and the rest compiles them
process.env.NODE_COMPILE_CACHE ??= fileURLToPath(new URL('node_modules/.cache/node-compile', import.meta.url));

// vite.config.mjs is not merged in: a run needs neither the bundle nor the dev server.
export default defineConfig({
  plugins: [jsxInJs()],
  test: {
    // Each test starts with fresh mocks, spies and globals, whether or not the one before it finished.
    mockReset: true,
    restoreMocks: true,
    unstubGlobals: true,
    // The cache lives in node_modules, which CI deletes before every install.
    fsModuleCache: false,
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['test/**/*.test.js'],
          exclude: [...configDefaults.exclude, forms],
          environment: 'node',
          // Files mock axios and stub window, so each gets its own worker. Set, not left to default, so
          // Vitest stops suggesting otherwise.
          isolate: true,
          sequence: { groupOrder: 1 }
        }
      },
      {
        extends: true,
        test: {
          name: 'form',
          include: [forms],
          // These share harness.js and its mocks, so they share workers and load React, rjsf and the
          // store once. A file added here keeps its form ids unique and mocks nothing of its own.
          isolate: false,
          maxWorkers: 2,
          sequence: { groupOrder: 0 }
        }
      }
    ]
  }
});
