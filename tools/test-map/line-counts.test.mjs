import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineCounts } from './line-counts.mjs';

test('counts lines of production and of tests per app, the packages filed with the suite that covers them', () => {
  const counts = lineCounts([
    { path: 'apps/api/src/app/ordering/orders.controller.ts', source: 'const a = 1;\n\nconst b = 2;' },
    { path: 'apps/api/src/app/ordering/order-holds.spec.ts', source: '// a comment\nit();' },
    { path: 'apps/vendor-frontend/src/app/orders/orders.html', source: '<p>Commandes</p>' },
    { path: 'packages/ordering/src/order/order-book.ts', source: 'a;\nb;\nc;' },
    { path: 'test/src/ordering/accept-order/accept-order.spec.ts', source: 'it();\nit();' },
    { path: 'tools/test-map/generate.mjs', source: 'run();' },
  ]);

  assert.deepEqual(counts, {
    api: { production: 2, test: 1 },
    'vendor-frontend': { production: 1, test: 0 },
    'test (packages suite)': { production: 3, test: 2 },
  });
});
