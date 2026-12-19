import { randomBytes } from 'node:crypto';
import type { Pool } from 'pg';
import { DataKey } from '../../domain/data-key';
import { FoundKeys } from '../../domain/found-keys';
import { KeyName } from '../../domain/key-name';
import { KeyShreddedError } from '../../domain/key-shredded.error';
import { DataEncryptionKeyStore } from '../../ports/data-encryption-key-store';
import { MasterKeyring } from './master-keyring';
import { WrappedKey } from './wrapped-key';

// Data keys are AES-256-GCM data keys, stored envelope-encrypted under a master
// key from the keyring: the row holds `iv(12) || authTag(16) || ciphertext` plus
// the key_version that wrapped it. Master keys never touch the database, so a DB
// dump alone can't unwrap anything. Subject id is the GCM AAD, binding each
// wrapped key to its owner. Wrapping always uses the ring's current version;
// unwrapping selects by the row's version, and a row read under an old version
// is lazily re-wrapped under the current one — so rotating the master key is a
// config change, not an outage.
//
// Bound to the Pool, not the ambient Queryable/UnitOfWork, on purpose. A vendor's key
// serves every stream of theirs: minted inside a transaction, its row would stay locked
// until that transaction commits, holding up the vendor's other work and risking a
// deadlock with stream locks taken in the other order. And a shred() can't see a mint
// another transaction has not committed: it would mark nothing, and the key would come
// alive after the erasure. Committing the mint at once narrows that to one statement.
// shred() is its own commit too, not atomic with the checkpoint of the ErasesVendors
// processor that calls it — so a retried poll shreds again, harmlessly.
type LiveKey = { subject_id: string; wrapped_key: Buffer; key_version: number };

export class PostgresDataEncryptionKeyStore implements DataEncryptionKeyStore {
  constructor(
    private readonly pool: Pool,
    private readonly keyring: MasterKeyring,
  ) {}

  async getOrCreateKeyFor(name: KeyName): Promise<DataKey> {
    const stored = name.value();
    const existing = (await this.liveKeys([name])).get(stored);
    if (existing) {
      return new DataKey(existing);
    }
    const wrapped = this.keyring.wrap(randomBytes(32), stored);
    await this.pool.query(
      'INSERT INTO data_keys (subject_id, wrapped_key, key_version) VALUES ($1, $2, $3) ON CONFLICT (subject_id) DO NOTHING',
      [stored, wrapped.bytes, wrapped.version],
    );
    // A concurrent minter may have won the ON CONFLICT race — re-read so both callers
    // return the one key that actually persisted.
    const key = (await this.liveKeys([name])).get(stored);
    if (key === undefined) {
      // The INSERT hit a tombstone, or a shred() raced this mint. Either way the subject
      // is erased: fail loudly rather than encrypt PII under a key no one may hold.
      throw new KeyShreddedError(name);
    }
    return new DataKey(key);
  }

  async findKeysFor(names: KeyName[]): Promise<FoundKeys> {
    return new FoundKeys(await this.liveKeys(names));
  }

  private async liveKeys(names: KeyName[]): Promise<Map<string, Buffer>> {
    const { rows } = await this.pool.query<LiveKey>(
      'SELECT subject_id, wrapped_key, key_version FROM data_keys WHERE subject_id = ANY($1) AND wrapped_key IS NOT NULL',
      [[...new Set(names.map((name) => name.value()))]],
    );
    return new Map(await Promise.all(rows.map(async (row) => [row.subject_id, await this.unwrapped(row)] as const)));
  }

  async shred(name: KeyName): Promise<void> {
    await this.pool.query(
      'UPDATE data_keys SET wrapped_key = NULL, key_version = NULL, shredded_at = now() WHERE subject_id = $1 AND shredded_at IS NULL',
      [name.value()],
    );
  }

  async scheduleShred(name: KeyName, at: Date): Promise<void> {
    await this.pool.query(
      'UPDATE data_keys SET shred_after = $2 WHERE subject_id = $1 AND shredded_at IS NULL',
      [name.value(), at],
    );
  }

  async shredDue(now: Date): Promise<void> {
    await this.pool.query(
      'UPDATE data_keys SET wrapped_key = NULL, key_version = NULL, shredded_at = now() WHERE shred_after <= $1 AND shredded_at IS NULL',
      [now],
    );
  }

  private async unwrapped({ subject_id, wrapped_key, key_version }: LiveKey): Promise<Buffer> {
    const wrapped = new WrappedKey(wrapped_key, key_version);
    const dataKey = this.keyring.unwrap(wrapped, subject_id);
    if (this.keyring.hasRotatedSince(wrapped)) {
      await this.rewrap(subject_id, dataKey, wrapped);
    }
    return dataKey;
  }

  // Lazy rotation: after a successful unwrap under an old version, re-wrap the
  // same data key under the current master key. The data key never changes, only
  // its wrapping. The key_version guard makes this a compare-and-set: a
  // concurrent re-wrap is a no-op, and a racing shred wins — the tombstone's null
  // key_version matches no version, so an erased key is never resurrected.
  private async rewrap(subjectId: string, dataKey: Buffer, stale: WrappedKey): Promise<void> {
    const current = this.keyring.wrap(dataKey, subjectId);
    await this.pool.query(
      'UPDATE data_keys SET wrapped_key = $1, key_version = $2 WHERE subject_id = $3 AND key_version = $4',
      [current.bytes, current.version, subjectId, stale.version],
    );
  }
}
