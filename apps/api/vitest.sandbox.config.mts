import { defineConfig } from 'vitest/config';
import swc from 'unplugin-swc';

// Contracts run against Stripe's sandbox, nightly and by hand: they need a sandbox key
// and the network, so neither `nx test api` nor CI on a push runs them.
export default defineConfig(() => ({
  root: __dirname,
  cacheDir: '../../node_modules/.vite/api-sandbox',
  resolve: { tsconfigPaths: true },
  plugins: [
    swc.vite({
      jsc: {
        target: 'es2021',
        transform: { legacyDecorator: true, decoratorMetadata: true },
        keepClassNames: true,
      },
    }),
  ],
  test: {
    name: 'api-sandbox',
    watch: false,
    globals: true,
    environment: 'node',
    // `.sandbox.ts`, not `.spec.ts` — invisible to every other runner by construction.
    include: ['src/**/*.sandbox.ts'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // One sandbox, shared state: one file at a time.
    fileParallelism: false,
    reporters: ['default'],
  },
}));
