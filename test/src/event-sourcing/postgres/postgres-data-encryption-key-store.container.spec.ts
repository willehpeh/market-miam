import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import type { Pool } from 'pg';
import { DataKey, MasterKeyring, MasterKeyVersionMissingError, PostgresDataEncryptionKeyStore, KeyName, SHREDDED } from '@market-miam/event-sourcing';
import { dataKeysContract } from '../data-encryption-key-store.contract';
import { PostgresHarness, startPostgres } from './testcontainer';

const MASTER_KEY = randomBytes(32);
const text = 'personal data';
const bound = Buffer.from('container');
const vendor1 = new KeyName('vendor-1');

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
    const dataKey = await new PostgresDataEncryptionKeyStore(pg.pool, MasterKeyring.single(MASTER_KEY)).getOrCreateKeyFor(vendor1);
    const encrypted = dataKey.encrypt(text, bound);

    const { rows } = await pg.pool.query<{ wrapped_key: Buffer; key_version: number }>(
      'SELECT wrapped_key, key_version FROM data_keys WHERE subject_id = $1',
      ['vendor-1'],
    );
    expect(() => new DataKey(rows[0].wrapped_key.subarray(12 + 16)).decrypt(encrypted, bound)).toThrow();
    expect(rows[0].wrapped_key).toHaveLength(12 + 16 + 32);
    expect(rows[0].key_version).toBe(1);
  });

  it('cannot unwrap a key with the wrong master key', async () => {
    await new PostgresDataEncryptionKeyStore(pg.pool, MasterKeyring.single(MASTER_KEY)).getOrCreateKeyFor(vendor1);

    await expect(
      new PostgresDataEncryptionKeyStore(pg.pool, MasterKeyring.single(randomBytes(32))).findKeysFor([vendor1]),
    ).rejects.toThrow();
  });

  it('serializes a concurrent first-mint into one stable key', async () => {
    const keys = new PostgresDataEncryptionKeyStore(pg.pool, MasterKeyring.single(MASTER_KEY));

    const [a, b] = await Promise.all([
      keys.getOrCreateKeyFor(vendor1),
      keys.getOrCreateKeyFor(vendor1),
    ]);

    expect(b.decrypt(a.encrypt(text, bound), bound)).toBe(text);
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
    const encrypted = (await preRotation().getOrCreateKeyFor(vendor1)).encrypt(text, bound);

    const found = (await rotated().findKeysFor([vendor1])).keyFor(vendor1);

    expect(found.decrypt(encrypted, bound)).toBe(text);
  });

  it('re-wraps an old-version row under the current version on read', async () => {
    const encrypted = (await preRotation().getOrCreateKeyFor(vendor1)).encrypt(text, bound);

    await rotated().findKeysFor([vendor1]);

    expect(await storedVersion('vendor-1')).toBe(2);
    // The re-wrapped row no longer needs the old master key — and still holds
    // the same data key, so existing event ciphertexts stay decryptable.
    const afterRetirement = (await retired().findKeysFor([vendor1])).keyFor(vendor1);
    expect(afterRetirement.decrypt(encrypted, bound)).toBe(text);
  });

  it('mints new keys under the current version', async () => {
    await rotated().getOrCreateKeyFor(vendor1);

    expect(await storedVersion('vendor-1')).toBe(2);
  });

  it('leaves a current-version row untouched on read', async () => {
    await rotated().getOrCreateKeyFor(vendor1);
    const before = (await pg.pool.query<{ wrapped_key: Buffer }>(
      'SELECT wrapped_key FROM data_keys WHERE subject_id = $1', ['vendor-1'],
    )).rows[0].wrapped_key;

    await rotated().findKeysFor([vendor1]);

    const after = (await pg.pool.query<{ wrapped_key: Buffer }>(
      'SELECT wrapped_key FROM data_keys WHERE subject_id = $1', ['vendor-1'],
    )).rows[0].wrapped_key;
    expect(after.equals(before)).toBe(true);
  });

  it('does not resurrect a key shredded between the rewrap read and its write', async () => {
    const encrypted = (await preRotation().getOrCreateKeyFor(vendor1)).encrypt(text, bound);
    const shredding = new PostgresDataEncryptionKeyStore(pg.pool, MasterKeyring.single(OLD));
    // The pool boundary is where the race lives: the shred commits after findKeysFor has
    // unwrapped the old-version row, and before its rewrap writes the row back.
    const racingPool = {
      query: async (text: string, values?: unknown[]) => {
        if (text.startsWith('UPDATE data_keys SET wrapped_key = $1')) {
          await shredding.shred(vendor1);
        }
        return pg.pool.query(text, values);
      },
    } as unknown as Pool;

    await new PostgresDataEncryptionKeyStore(racingPool, new MasterKeyring(new Map([[1, OLD], [2, NEW]]), 2)).findKeysFor([vendor1]);

    expect((await rotated().findKeysFor([vendor1])).keyFor(vendor1).decrypt(encrypted, bound)).toBe(SHREDDED);
  });

  it('refuses a row wrapped under a retired master key', async () => {
    await preRotation().getOrCreateKeyFor(vendor1);

    await expect(retired().findKeysFor([vendor1])).rejects.toThrow(MasterKeyVersionMissingError);
  });
});
