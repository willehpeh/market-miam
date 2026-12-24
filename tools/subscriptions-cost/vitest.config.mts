import { defineConfig } from 'vitest/config';
import swc from 'unplugin-swc';

process.env.TZ = 'America/New_York';

export default defineConfig(() => ({
  root: `${import.meta.dirname}/../../apps/api`,
  cacheDir: '../../node_modules/.vite/subscriptions-cost',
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
    name: 'subscriptions-cost',
    watch: false,
    globals: true,
    environment: 'node',
    include: ['../../tools/subscriptions-cost/*.measure.ts'],
    testTimeout: 0,
    hookTimeout: 180_000,
    fileParallelism: false,
    reporters: ['default'],
  },
}));
