import { randomBytes } from 'node:crypto';
import { LocalDate } from '@market-miam/common';
import { DataKey } from '@market-miam/event-sourcing';
import { VendorMarketDay } from '../order';
import { FoundMarketDayKeys } from './found-market-day-keys';
import { MarketDayKeyStore } from './market-day-key-store';

export class InMemoryMarketDayKeyStore implements MarketDayKeyStore {
  private readonly keys = new Map<string, { day: VendorMarketDay; key: Buffer }>();

  async getOrCreateKeyFor(day: VendorMarketDay): Promise<DataKey> {
    let held = this.keys.get(day.id());
    if (!held) {
      held = { day, key: randomBytes(32) };
      this.keys.set(day.id(), held);
    }
    return new DataKey(held.key);
  }

  async findKeysFor(days: VendorMarketDay[]): Promise<FoundMarketDayKeys> {
    const found = new Map<string, Buffer>();
    for (const day of days) {
      const held = this.keys.get(day.id());
      if (held) {
        found.set(day.id(), held.key);
      }
    }
    return new FoundMarketDayKeys(found);
  }

  async deleteBefore(date: LocalDate): Promise<void> {
    for (const [id, { day }] of this.keys) {
      if (day.isBefore(date)) {
        this.keys.delete(id);
      }
    }
  }
}
