import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import type { Pool } from 'pg';
import { MasterKeyring, PostgresDataEncryptionKeyStore, KeyName } from '@market-miam/event-sourcing';
import { dataKeysContract } from '../data-encryption-key-store.contract';
import { PostgresHarness, startPostgres } from './testcontainer';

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

dataKeysContract('PostgresDataEncryptionKeyStore', () => new PostgresDataEncryptionKeyStore(pg.pool, MasterKeyring.single(MASTER_KEY)));

describe('PostgresDataEncryptionKeyStore envelope encryption', () => {
  it('stores the data key wrapped, never in the clear', async () => {
    const dataKey = await new PostgresDataEncryptionKeyStore(pg.pool, MasterKeyring.single(MASTER_KEY)).getOrCreateKeyFor(new KeyName('vendor-1'));

    const { rows } = await pg.pool.query<{ wrapped_key: Buffer; key_version: number }>(
      'SELECT wrapped_key, key_version FROM data_keys WHERE subject_id = $1',
      ['vendor-1'],
    );
    expect(rows[0].wrapped_key.includes(dataKey)).toBe(false);
    expect(rows[0].wrapped_key).toHaveLength(12 + 16 + 32);
    expect(rows[0].key_version).toBe(1);
  });

  it('cannot unwrap a key with the wrong master key', async () => {
    await new PostgresDataEncryptionKeyStore(pg.pool, MasterKeyring.single(MASTER_KEY)).getOrCreateKeyFor(new KeyName('vendor-1'));

    await expect(
      new PostgresDataEncryptionKeyStore(pg.pool, MasterKeyring.single(randomBytes(32))).findKeysFor([new KeyName('vendor-1')]),
    ).rejects.toThrow();
  });

  it('serializes a concurrent first-mint into one stable key', async () => {
    const keys = new PostgresDataEncryptionKeyStore(pg.pool, MasterKeyring.single(MASTER_KEY));

    const [a, b] = await Promise.all([
      keys.getOrCreateKeyFor(new KeyName('vendor-1')),
      keys.getOrCreateKeyFor(new KeyName('vendor-1')),
    ]);

    expect(a.equals(b)).toBe(true);
    const { rows } = await pg.pool.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM data_keys WHERE subject_id = $1',
      ['vendor-1'],
    );
    expect(rows[0].n).toBe(1);
  });
});

describe('PostgresDataEncryptionKeyStore master key rotation', () => {
  const OLD = randomBytes(32);
  const NEW = randomBytes(32);
  // Mid-rotation ring: both keys present, new mints under version 2.
  const rotated = () => new PostgresDataEncryptionKeyStore(pg.pool, new MasterKeyring(new Map([[1, OLD], [2, NEW]]), 2));
  // Post-retirement ring: the old key is gone.
  const retired = () => new PostgresDataEncryptionKeyStore(pg.pool, new MasterKeyring(new Map([[2, NEW]]), 2));
  const preRotation = () => new PostgresDataEncryptionKeyStore(pg.pool, MasterKeyring.single(OLD));

  const storedVersion = async (subjectId: string): Promise<number> => {
    const { rows } = await pg.pool.query<{ key_version: number }>(
      'SELECT key_version FROM data_keys WHERE subject_id = $1',
      [subjectId],
    );
    return rows[0].key_version;
  };

  it('unwraps a row wrapped under an old version', async () => {
    const minted = await preRotation().getOrCreateKeyFor(new KeyName('vendor-1'));

    const found = (await rotated().findKeysFor([new KeyName('vendor-1')])).get('vendor-1');

    expect(found?.equals(minted)).toBe(true);
  });

  it('re-wraps an old-version row under the current version on read', async () => {
    const minted = await preRotation().getOrCreateKeyFor(new KeyName('vendor-1'));

    await rotated().findKeysFor([new KeyName('vendor-1')]);

    expect(await storedVersion('vendor-1')).toBe(2);
    // The re-wrapped row no longer needs the old master key — and still holds
    // the same data key, so existing event ciphertexts stay decryptable.
    const afterRetirement = (await retired().findKeysFor([new KeyName('vendor-1')])).get('vendor-1');
    expect(afterRetirement?.equals(minted)).toBe(true);
  });

  it('mints new keys under the current version', async () => {
    await rotated().getOrCreateKeyFor(new KeyName('vendor-1'));

    expect(await storedVersion('vendor-1')).toBe(2);
  });

  it('leaves a current-version row untouched on read', async () => {
    await rotated().getOrCreateKeyFor(new KeyName('vendor-1'));
    const before = (await pg.pool.query<{ wrapped_key: Buffer }>(
      'SELECT wrapped_key FROM data_keys WHERE subject_id = $1', ['vendor-1'],
    )).rows[0].wrapped_key;

    await rotated().findKeysFor([new KeyName('vendor-1')]);

    const after = (await pg.pool.query<{ wrapped_key: Buffer }>(
      'SELECT wrapped_key FROM data_keys WHERE subject_id = $1', ['vendor-1'],
    )).rows[0].wrapped_key;
    expect(after.equals(before)).toBe(true);
  });

  it('does not resurrect a key shredded between the rewrap read and its write', async () => {
    await preRotation().getOrCreateKeyFor(new KeyName('vendor-1'));
    const shredding = new PostgresDataEncryptionKeyStore(pg.pool, MasterKeyring.single(OLD));
    // The pool boundary is where the race lives: the shred commits after findKeysFor has
    // unwrapped the old-version row, and before its rewrap writes the row back.
    const racingPool = {
      query: async (text: string, values?: unknown[]) => {
        if (text.startsWith('UPDATE data_keys SET wrapped_key = $1')) {
          await shredding.shred(new KeyName('vendor-1'));
        }
        return pg.pool.query(text, values);
      },
    } as unknown as Pool;

    await new PostgresDataEncryptionKeyStore(racingPool, new MasterKeyring(new Map([[1, OLD], [2, NEW]]), 2)).findKeysFor([new KeyName('vendor-1')]);

    expect((await rotated().findKeysFor([new KeyName('vendor-1')])).has('vendor-1')).toBe(false);
  });

  it('fails loudly naming the version when a row was wrapped under a retired key', async () => {
    await preRotation().getOrCreateKeyFor(new KeyName('vendor-1'));

    await expect(retired().findKeysFor([new KeyName('vendor-1')])).rejects.toThrow(/key_version 1/);
  });
});
