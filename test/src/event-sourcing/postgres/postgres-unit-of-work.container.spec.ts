import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import { DomainEvent, PostgresEventStore, PostgresUnitOfWork } from '@market-miam/event-sourcing';
import { PostgresHarness, startPostgres } from './testcontainer';

const registered: DomainEvent = { type: 'VendorRegistered', payload: {}, version: 1 };

describe('PostgresUnitOfWork, when Postgres answers too late', () => {
  let pg: PostgresHarness;
  let instance: Pool;
  let otherInstance: Pool;

  beforeAll(async () => {
    pg = await startPostgres();
  });

  afterAll(async () => {
    await pg?.stop();
  });

  beforeEach(async () => {
    await pg.reset();
    instance = new Pool({ connectionString: pg.connectionString, query_timeout: 300 });
    otherInstance = new Pool({ connectionString: pg.connectionString, query_timeout: 300 });
  });

  afterEach(async () => {
    await Promise.all([instance.end(), otherInstance.end()]);
  });

  it('an append that timed out waiting its turn does not block the appends after it', async () => {
    const slow = new PostgresUnitOfWork(pg.pool);
    await slow.transaction(async () => {
      await new PostgresEventStore(pg.pool, slow).append('vendor-slow', [registered], 0);
      await expect(new PostgresEventStore(instance).append('vendor-late', [registered], 0)).rejects.toThrow();
    });

    const next = new PostgresEventStore(otherInstance).append('vendor-next', [registered], 0);

    await expect(next).resolves.toBeUndefined();
  });
});
