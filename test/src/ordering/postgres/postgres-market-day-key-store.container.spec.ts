import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { MasterKeyring } from '@market-miam/event-sourcing';
import { PostgresMarketDayKeyStore, VendorMarketDay } from '@market-miam/ordering';
import { marketDayKeyStoreContract } from '../market-day-key-store.contract';
import { PostgresHarness, startPostgres } from '../../event-sourcing/postgres/testcontainer';

const MASTER_KEY = randomBytes(32);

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

marketDayKeyStoreContract('PostgresMarketDayKeyStore', () => new PostgresMarketDayKeyStore(pg.pool, MasterKeyring.single(MASTER_KEY)));

describe('PostgresMarketDayKeyStore envelope encryption', () => {
  it('stores a market day’s key wrapped, never in the clear', async () => {
    const day = VendorMarketDay.from({ vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21' });
    const key = await new PostgresMarketDayKeyStore(pg.pool, MasterKeyring.single(MASTER_KEY)).getOrCreateKeyFor(day);

    const { rows } = await pg.pool.query<{ wrapped_key: Buffer }>('SELECT wrapped_key FROM market_day_keys');

    expect(rows[0].wrapped_key.includes(key)).toBe(false);
  });
});
