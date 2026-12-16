import { test } from 'node:test';
import assert from 'node:assert/strict';
import { logDurations, reportDurations } from './durations.mjs';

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

test('reads each file’s duration from a nightly log, Vitest’s colours and GitHub’s timestamps stripped, by its project’s root', () => {
  const colour = (code, text) => `\u001b[${code}m${text}\u001b[39m`;
  const log = [
    `2026-12-16T14:27:29.8137367Z  ${colour(32, '✓')} ${colour(30, 'api-scenario')} src/app/vendor-lifecycle.scenario.ts (1 test)${colour(33, ' 11643ms')}`,
    `2026-12-16T14:27:29.8138160Z    ${colour(32, '✓')} A vendor's life, from invitation to erasure (1)`,
    `2026-12-16T14:27:29.8138719Z      ${colour(32, '✓')} opens her account, lets her set up and publish, and erases her, account and all${colour(33, ' 781ms')}`,
    `2026-12-16T14:28:34.8339319Z  ${colour(31, '❯')} ${colour(30, 'api-sandbox')} src/app/ordering/stripe/stripe-payments.sandbox.ts (20 tests | 1 failed)${colour(33, ' 56077ms')}`,
    `2026-12-16T14:28:35.0000000Z  Test Files  2 passed (2)`,
  ].join('\n');

  assert.deepEqual(logDurations(log, { 'api-scenario': 'apps/api', 'api-sandbox': 'apps/api' }), {
    'apps/api/src/app/vendor-lifecycle.scenario.ts': 11643,
    'apps/api/src/app/ordering/stripe/stripe-payments.sandbox.ts': 56077,
  });
});
