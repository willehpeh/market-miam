import { randomBytes } from 'node:crypto';
import { LocalDate } from '@market-miam/common';
import { DataKey, MasterKeyring, Queryable, WrappedKey } from '@market-miam/event-sourcing';
import { VendorMarketDay } from '../order';
import { FoundMarketDayKeys } from './found-market-day-keys';
import { MarketDayKeyStore } from './market-day-key-store';

type MarketDayKeyRow = { market_day_id: string; wrapped_key: Buffer; key_version: number };

export class PostgresMarketDayKeyStore implements MarketDayKeyStore {
  constructor(
    private readonly db: Queryable,
    private readonly keyring: MasterKeyring,
  ) {}

  async getOrCreateKeyFor(day: VendorMarketDay): Promise<DataKey> {
    const minted = this.keyring.wrap(randomBytes(32), day.id());
    const { rows } = await this.db.query<MarketDayKeyRow>(
      `INSERT INTO market_day_keys (market_day_id, day, wrapped_key, key_version) VALUES ($1, $2, $3, $4)
       ON CONFLICT (market_day_id) DO UPDATE SET market_day_id = EXCLUDED.market_day_id
       RETURNING market_day_id, wrapped_key, key_version`,
      [day.id(), day.value().date, minted.bytes, minted.version],
    );
    return new DataKey(this.unwrapped(rows[0]));
  }

  async findKeysFor(days: VendorMarketDay[]): Promise<FoundMarketDayKeys> {
    const { rows } = await this.db.query<MarketDayKeyRow>(
      'SELECT market_day_id, wrapped_key, key_version FROM market_day_keys WHERE market_day_id = ANY($1)',
      [days.map((day) => day.id())],
    );
    return new FoundMarketDayKeys(new Map(rows.map((row) => [row.market_day_id, this.unwrapped(row)])));
  }

  async deleteBefore(date: LocalDate): Promise<void> {
    await this.db.query('DELETE FROM market_day_keys WHERE day < $1', [date.value()]);
  }

  private unwrapped({ market_day_id, wrapped_key, key_version }: MarketDayKeyRow): Buffer {
    return this.keyring.unwrap(new WrappedKey(wrapped_key, key_version), market_day_id);
  }
}
