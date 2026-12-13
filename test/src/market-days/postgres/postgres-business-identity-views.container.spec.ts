import { afterAll, beforeAll, beforeEach } from 'vitest';
import { Queryable } from '@market-miam/event-sourcing';
import { BusinessIdentityView, BusinessIdentityViews, BusinessIdentityViewStore } from '@market-miam/market-days';
import { businessIdentityViewsContract } from '../business-identity-views.contract';
import { PostgresHarness, startPostgres } from '../../event-sourcing/postgres/testcontainer';

class PostgresBusinessIdentityViews implements BusinessIdentityViews, BusinessIdentityViewStore {
  constructor(readonly db: Queryable) {}

  async findByVendor(): Promise<BusinessIdentityView | undefined> {
    return undefined;
  }

  async recordIdentity(): Promise<void> {
    return;
  }

  async recordName(): Promise<void> {
    return;
  }

  async remove(): Promise<void> {
    return;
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

businessIdentityViewsContract('PostgresBusinessIdentityViews', () => new PostgresBusinessIdentityViews(pg.pool));
