import { afterAll, beforeAll, beforeEach } from 'vitest';
import { randomBytes } from 'node:crypto';
import type { Pool } from 'pg';
import { MasterKeyring } from '@market-miam/event-sourcing';
import { MarketDayKeyStore } from '@market-miam/ordering';
import { marketDayKeyStoreContract } from '../market-day-key-store.contract';
import { PostgresHarness, startPostgres } from '../../event-sourcing/postgres/testcontainer';

class PostgresMarketDayKeyStore implements MarketDayKeyStore {
  constructor(
    readonly pool: Pool,
    readonly keyring: MasterKeyring,
  ) {}

  async getOrCreateKeyFor(): Promise<Buffer> {
    return Buffer.alloc(0);
  }

  async findKeysFor(): Promise<Map<string, Buffer>> {
    return new Map();
  }

  async deleteBefore(): Promise<void> {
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

marketDayKeyStoreContract('PostgresMarketDayKeyStore', () => new PostgresMarketDayKeyStore(pg.pool, MasterKeyring.single(randomBytes(32))));
