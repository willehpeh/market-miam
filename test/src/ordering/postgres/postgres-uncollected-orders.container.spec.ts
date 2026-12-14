import { afterAll, beforeAll, beforeEach } from 'vitest';
import { Queryable } from '@market-miam/event-sourcing';
import { UncollectedOrder, UncollectedOrders, UncollectedOrdersStore, VendorMarketDay } from '@market-miam/ordering';
import { uncollectedOrdersContract } from '../uncollected-orders.contract';
import { PostgresHarness, startPostgres } from '../../event-sourcing/postgres/testcontainer';

class PostgresUncollectedOrders implements UncollectedOrders, UncollectedOrdersStore {
  constructor(private readonly db: Queryable) {}

  async add(_order: UncollectedOrder): Promise<void> {
    return;
  }

  async remove(_orderId: string): Promise<void> {
    return;
  }

  async days(): Promise<VendorMarketDay[]> {
    return [];
  }

  async clear(): Promise<void> {
    return;
  }
}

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
