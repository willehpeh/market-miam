import { afterAll, beforeAll, beforeEach } from 'vitest';
import { PostgresUncollectedOrders } from '@market-miam/ordering';
import { uncollectedOrdersContract } from '../uncollected-orders.contract';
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

uncollectedOrdersContract('PostgresUncollectedOrders', () => new PostgresUncollectedOrders(pg.pool));
