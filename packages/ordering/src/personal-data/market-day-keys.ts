import { Clock } from '@market-miam/common';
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
import { MarketDayOverError } from './market-day-over.error';

export class MarketDayKeys implements DataEncryptionKeys {
  constructor(
    private readonly store: MarketDayKeyStore,
    private readonly clock: Clock,
  ) {}

  async toEncrypt(event: DomainEvent): Promise<DataKey> {
    const day = this.dayOf(event);
    if (day.isBefore(this.clock.now().inParis().date())) {
      throw new MarketDayOverError(day);
    }
    return new DataKey(await this.store.getOrCreateKeyFor(day));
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
