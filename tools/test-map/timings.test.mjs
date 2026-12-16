import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recordRun } from './timings.mjs';

test('adds a run’s durations to each file’s, keeping its last five with their date and machine, a file the run left out unchanged', () => {
  const past = (ms, day) => ({ ms, takenAt: `2026-12-1${day}`, machine: 'cloud session' });
  const timings = {
    'apps/api/src/app/ordering/order-holds.spec.ts': [past(300, 1), past(310, 2), past(320, 3), past(330, 4), past(340, 5)],
    'apps/api/src/app/market-day.scenario.ts': [past(9000, 5)],
  };

  const recorded = recordRun(timings, {
    takenAt: '2026-12-16',
    machine: 'cloud session',
    durations: { 'apps/api/src/app/ordering/order-holds.spec.ts': 350, 'test/src/ordering/accept-order/accept-order.spec.ts': 40 },
  });

  assert.deepEqual(recorded, {
    'apps/api/src/app/ordering/order-holds.spec.ts': [past(310, 2), past(320, 3), past(330, 4), past(340, 5), past(350, 6)],
    'apps/api/src/app/market-day.scenario.ts': [past(9000, 5)],
    'test/src/ordering/accept-order/accept-order.spec.ts': [past(40, 6)],
  });
});
