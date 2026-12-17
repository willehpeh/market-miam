import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roleOf } from './code-roles.mjs';

test('tells production code from tests, and both from everything else', () => {
  const roles = Object.fromEntries([
    'apps/api/src/app/ordering/orders.controller.ts',
    'apps/vendor-frontend/src/app/orders/orders.html',
    'packages/ordering/src/order/order-book.ts',
    'apps/api/src/app/ordering/order-holds.spec.ts',
    'apps/api/src/app/market-day.scenario.ts',
    'apps/api/src/app/ordering/stripe/stripe-payments.sandbox.ts',
    'apps/api/src/app/ops/accounts/auth0-management-api.tenant.ts',
    'test/src/ordering/payments.contract.ts',
    'apps/api/src/app/testing/vendor-api.ts',
    'test/src/clock-at.ts',
    'apps/vendor-frontend/src/styles.scss',
    'tools/test-map/generate.mjs',
    'docs/ORDERING-PLAN.md',
  ].map((path) => [path, roleOf(path)]));

  assert.deepEqual(roles, {
    'apps/api/src/app/ordering/orders.controller.ts': 'production',
    'apps/vendor-frontend/src/app/orders/orders.html': 'production',
    'packages/ordering/src/order/order-book.ts': 'production',
    'apps/api/src/app/ordering/order-holds.spec.ts': 'test',
    'apps/api/src/app/market-day.scenario.ts': 'test',
    'apps/api/src/app/ordering/stripe/stripe-payments.sandbox.ts': 'test',
    'apps/api/src/app/ops/accounts/auth0-management-api.tenant.ts': 'test',
    'test/src/ordering/payments.contract.ts': 'test',
    'apps/api/src/app/testing/vendor-api.ts': 'test',
    'test/src/clock-at.ts': 'test',
    'apps/vendor-frontend/src/styles.scss': null,
    'tools/test-map/generate.mjs': null,
    'docs/ORDERING-PLAN.md': null,
  });
});

test('counts the fakes, stubs and page objects in an app or package as tests', () => {
  const roles = [
    'packages/ordering/src/payments/in-memory-payments.ts',
    'packages/event-sourcing/src/adapters/in-memory/in-memory.event-store.ts',
    'packages/common/src/stub-clock.ts',
    'apps/api/src/app/ordering/stripe/fake-event-destinations.ts',
    'apps/vendor-frontend/src/app/orders/fake.orders.facade.ts',
    'apps/vendor-frontend/src/app/dashboard/dashboard.page-object.ts',
  ].map(roleOf);

  assert.deepEqual(roles, ['test', 'test', 'test', 'test', 'test', 'test']);
});
