import { randomBytes } from 'node:crypto';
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
    await this.db.query(
      'INSERT INTO market_day_keys (market_day_id, day, wrapped_key, key_version) VALUES ($1, $2, $3, $4) ON CONFLICT (market_day_id) DO NOTHING',
      [day.id(), day.value().date, this.keyring.wrap(randomBytes(32), day.id()), this.keyring.current],
    );
    return (await this.findKeysFor([day])).get(day.id()) as Buffer;
  }

  async findKeysFor(days: VendorMarketDay[]): Promise<Map<string, Buffer>> {
    const { rows } = await this.db.query<MarketDayKeyRow>(
      'SELECT market_day_id, wrapped_key, key_version FROM market_day_keys WHERE market_day_id = ANY($1)',
      [days.map((day) => day.id())],
    );
    return new Map(rows.map((row) => [row.market_day_id, this.keyring.unwrap(row.wrapped_key, row.key_version, row.market_day_id)]));
  }

  async deleteBefore(): Promise<void> {
    return;
  }
}
