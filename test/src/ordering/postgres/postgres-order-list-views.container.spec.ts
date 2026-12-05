import { afterAll, beforeAll, beforeEach } from 'vitest';
import { PostgresOrderListViews } from '@market-miam/ordering';
import { orderListViewsContract } from '../order-list-views.contract';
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

orderListViewsContract('PostgresOrderListViews', () => new PostgresOrderListViews(pg.pool));
