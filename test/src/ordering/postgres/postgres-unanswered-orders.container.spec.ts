import { afterAll, beforeAll, beforeEach } from 'vitest';
import { PostgresUnansweredOrders } from '@market-miam/ordering';
import { unansweredOrdersContract } from '../unanswered-orders.contract';
import { PostgresHarness, startPostgres } from '../../event-sourcing/postgres/testcontainer';

let pg: PostgresHarness;

beforeAll(async () => {
  pg = await startPostgres();
});

afterAll(async () => {
  await pg?.stop();
});

beforeEach(async () => {
  await pg.reset();
});

unansweredOrdersContract('PostgresUnansweredOrders', () => new PostgresUnansweredOrders(pg.pool));
