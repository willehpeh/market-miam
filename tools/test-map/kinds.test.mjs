import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kindTotals } from './kinds.mjs';

test('totals the tests of each kind, in the map’s order of kinds, a kind with none at zero', () => {
  const totals = kindTotals([
    { kind: 'API', tests: [{}, {}] },
    { kind: 'Unit', tests: [{}, {}, {}] },
    { kind: 'E2E', tests: [{}] },
    { kind: 'Unit', tests: [{}] },
  ]);

  assert.deepEqual(totals, [
    { kind: 'Unit', tests: 4 },
    { kind: 'Component', tests: 0 },
    { kind: 'Integration', tests: 0 },
    { kind: 'API', tests: 2 },
    { kind: 'E2E', tests: 1 },
  ]);
});
