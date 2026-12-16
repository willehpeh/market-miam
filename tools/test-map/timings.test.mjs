import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recordRun, timingOf, timingsTaken } from './timings.mjs';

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

test('answers a file’s average over its runs, in whole milliseconds, and how many runs, or nothing for a file never timed', () => {
  const timings = {
    'apps/api/src/app/ordering/order-holds.spec.ts': [
      { ms: 300, takenAt: '2026-12-15', machine: 'cloud session' },
      { ms: 351, takenAt: '2026-12-16', machine: 'cloud session' },
    ],
  };

  assert.deepEqual(timingOf(timings, 'apps/api/src/app/ordering/order-holds.spec.ts'), { averageMs: 326, runs: 2 });
  assert.equal(timingOf(timings, 'test/src/ordering/accept-order/accept-order.spec.ts'), null);
});

test('answers when the timings were taken, earliest to latest, and on which machines, or nothing before any run', () => {
  const timings = {
    'apps/api/src/app/ordering/order-holds.spec.ts': [
      { ms: 300, takenAt: '2026-12-14', machine: 'cloud session' },
      { ms: 351, takenAt: '2026-12-16', machine: 'cloud session' },
    ],
    'apps/api/src/app/market-day.scenario.ts': [{ ms: 9000, takenAt: '2026-12-15', machine: 'GitHub runner' }],
  };

  assert.deepEqual(timingsTaken(timings), { from: '2026-12-14', to: '2026-12-16', machines: ['cloud session', 'GitHub runner'] });
  assert.equal(timingsTaken({}), null);
});
