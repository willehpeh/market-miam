import { afterAll, beforeAll, beforeEach } from 'vitest';
import { Instant } from '@market-miam/common';
import { Queryable } from '@market-miam/event-sourcing';
import { UnansweredOrder, UnansweredOrders, UnansweredOrdersStore } from '@market-miam/ordering';
import { VendorId } from '@market-miam/shared-kernel';
import { unansweredOrdersContract } from '../unanswered-orders.contract';
import { PostgresHarness, startPostgres } from '../../event-sourcing/postgres/testcontainer';

class PostgresUnansweredOrders implements UnansweredOrders, UnansweredOrdersStore {
  constructor(private readonly db: Queryable) {}

  async add(_order: UnansweredOrder): Promise<void> {
    return;
  }

  async remove(_orderId: string): Promise<void> {
    return;
  }

  async pastAnswerBy(_now: Instant): Promise<UnansweredOrder[]> {
    return [];
  }

  async awaitingAnswerFrom(_vendorId: VendorId): Promise<UnansweredOrder[]> {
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

unansweredOrdersContract('PostgresUnansweredOrders', () => new PostgresUnansweredOrders(pg.pool));
