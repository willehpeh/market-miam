import { randomBytes } from 'node:crypto';
import { VendorMarketDay } from '../order';
import { MarketDayKeyStore } from './market-day-key-store';

export class InMemoryMarketDayKeyStore implements MarketDayKeyStore {
  private readonly keys = new Map<string, Buffer>();

  async getOrCreateKeyFor(day: VendorMarketDay): Promise<Buffer> {
    let key = this.keys.get(day.id());
    if (!key) {
      key = randomBytes(32);
      this.keys.set(day.id(), key);
    }
    return key;
  }

  async findKeysFor(days: VendorMarketDay[]): Promise<Map<string, Buffer>> {
    const found = new Map<string, Buffer>();
    for (const day of days) {
      const key = this.keys.get(day.id());
      if (key) {
        found.set(day.id(), key);
      }
    }
    return found;
  }
}
