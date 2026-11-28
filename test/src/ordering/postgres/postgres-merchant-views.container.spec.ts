import { afterAll, beforeAll, beforeEach } from 'vitest';
import { PostgresMerchantViews } from '@market-miam/ordering';
import { merchantViewsContract } from '../merchant-views.contract';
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

merchantViewsContract('PostgresMerchantViews', () => new PostgresMerchantViews(pg.pool));
