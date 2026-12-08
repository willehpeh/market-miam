import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { MasterKeyring, Queryable } from '@market-miam/event-sourcing';
import { VendorMarketDay } from '../order';
import { MarketDayKeyStore } from './market-day-key-store';

type MarketDayKeyRow = { market_day_id: string; wrapped_key: Buffer; key_version: number };

export class PostgresMarketDayKeyStore implements MarketDayKeyStore {
  constructor(
    private readonly db: Queryable,
    private readonly keyring: MasterKeyring,
  ) {}

  async getOrCreateKeyFor(day: VendorMarketDay): Promise<Buffer> {
    const key = randomBytes(32);
    await this.db.query('INSERT INTO market_day_keys (market_day_id, day, wrapped_key, key_version) VALUES ($1, $2, $3, $4)', [
      day.id(),
      day.value().date,
      wrap(key, this.keyring.currentKey(), day.id()),
      this.keyring.current,
    ]);
    return key;
  }

  async findKeysFor(days: VendorMarketDay[]): Promise<Map<string, Buffer>> {
    const { rows } = await this.db.query<MarketDayKeyRow>(
      'SELECT market_day_id, wrapped_key, key_version FROM market_day_keys WHERE market_day_id = ANY($1)',
      [days.map((day) => day.id())],
    );
    return new Map(rows.map((row) => [row.market_day_id, unwrap(row.wrapped_key, this.keyring.keyFor(row.key_version), row.market_day_id)]));
  }

  async deleteBefore(): Promise<void> {
    return;
  }
}

function wrap(dataKey: Buffer, masterKey: Buffer, aad: string): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', masterKey, iv);
  cipher.setAAD(Buffer.from(aad, 'utf8'));
  const ciphertext = Buffer.concat([cipher.update(dataKey), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]);
}

function unwrap(wrapped: Buffer, masterKey: Buffer, aad: string): Buffer {
  const decipher = createDecipheriv('aes-256-gcm', masterKey, wrapped.subarray(0, 12));
  decipher.setAAD(Buffer.from(aad, 'utf8'));
  decipher.setAuthTag(wrapped.subarray(12, 28));
  return Buffer.concat([decipher.update(wrapped.subarray(28)), decipher.final()]);
}
