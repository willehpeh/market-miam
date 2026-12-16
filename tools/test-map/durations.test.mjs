import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reportDurations } from './durations.mjs';

test('reads each file’s duration, in whole milliseconds, from a Vitest JSON report, by its path from the root', () => {
  const report = {
    numTotalTests: 3,
    testResults: [
      { name: '/repo/apps/api/src/app/ordering/order-holds.spec.ts', startTime: 1000, endTime: 1250.6, status: 'passed', assertionResults: [{}, {}] },
      { name: '/repo/test/src/ordering/accept-order/accept-order.spec.ts', startTime: 2000, endTime: 2040.2, status: 'passed', assertionResults: [{}] },
    ],
  };

  assert.deepEqual(reportDurations(report, '/repo'), {
    'apps/api/src/app/ordering/order-holds.spec.ts': 251,
    'test/src/ordering/accept-order/accept-order.spec.ts': 40,
  });
});
