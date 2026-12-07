import {
  DataEncryptionKeys,
  DataKey,
  DecryptionKey,
  decryptionKeyFrom,
  DomainEvent,
  StoredEvent,
} from '@market-miam/event-sourcing';
import { VendorMarketDay, VendorMarketDaySnapshot } from '../order';
import { MarketDayKeyStore } from './market-day-key-store';

export class MarketDayKeys implements DataEncryptionKeys {
  constructor(private readonly store: MarketDayKeyStore) {}

  async toEncrypt(event: DomainEvent): Promise<DataKey> {
    return new DataKey(await this.store.getOrCreateKeyFor(this.dayOf(event)));
  }

  async toDecrypt(events: StoredEvent[]): Promise<DecryptionKey[]> {
    const days = events.map((event) => this.dayOf(event));
    const found = await this.store.findKeysFor(days);
    return days.map((day) => decryptionKeyFrom(found.get(day.id())));
  }

  private dayOf({ payload }: DomainEvent): VendorMarketDay {
    return VendorMarketDay.from(payload as VendorMarketDaySnapshot);
  }
}
