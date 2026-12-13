import { afterAll, beforeAll, beforeEach } from 'vitest';
import { PostgresBusinessIdentityViews } from '@market-miam/market-days';
import { businessIdentityViewsContract } from '../business-identity-views.contract';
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

businessIdentityViewsContract('PostgresBusinessIdentityViews', () => new PostgresBusinessIdentityViews(pg.pool));
