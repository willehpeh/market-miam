import { afterAll, beforeAll, beforeEach } from 'vitest';
import { randomBytes } from 'node:crypto';
import { MasterKeyring } from '@market-miam/event-sourcing';
import { PostgresMarketDayKeyStore } from '@market-miam/ordering';
import { marketDayKeyStoreContract } from '../market-day-key-store.contract';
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

marketDayKeyStoreContract('PostgresMarketDayKeyStore', () => new PostgresMarketDayKeyStore(pg.pool, MasterKeyring.single(randomBytes(32))));
