import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storyOf } from './scenarios.mjs';

test('answers the scenarios in the order of their descriptions, each carrying its own, leaving every other file out', () => {
  const files = [
    { file: 'apps/api/src/app/market-day.scenario.ts', tests: 10 },
    { file: 'apps/api/src/app/ordering/order-holds.spec.ts', tests: 4 },
    { file: 'apps/api/src/app/vendor-lifecycle.scenario.ts', tests: 1 },
  ];
  const descriptions = {
    'apps/api/src/app/vendor-lifecycle.scenario.ts': 'One vendor’s whole life.',
    'apps/api/src/app/market-day.scenario.ts': 'One Tuesday at Sceaux.',
  };

  assert.deepEqual(storyOf(files, descriptions), [
    { file: 'apps/api/src/app/vendor-lifecycle.scenario.ts', tests: 1, description: 'One vendor’s whole life.' },
    { file: 'apps/api/src/app/market-day.scenario.ts', tests: 10, description: 'One Tuesday at Sceaux.' },
  ]);
});
