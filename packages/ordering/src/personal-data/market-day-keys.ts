import { Clock } from '@market-miam/common';
import {
  DataEncryptionKeys,
  DataKey,
  DecryptionKey,
  DomainEvent,
  StoredEvent,
} from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { MarketDaySnapshot, marketDayFrom, VendorMarketDay } from '../order';
import { MarketDayKeyStore } from './market-day-key-store';
import { MarketDayOverError } from './market-day-over.error';

export class MarketDayKeys implements DataEncryptionKeys {
  constructor(
    private readonly store: MarketDayKeyStore,
    private readonly clock: Clock,
  ) {}

  async toEncrypt(event: DomainEvent, metadata?: Record<string, unknown>): Promise<DataKey> {
    const day = this.dayOf({ ...event, metadata });
    if (day.isOverAt(this.clock.now())) {
      throw new MarketDayOverError(day);
    }
    return this.store.getOrCreateKeyFor(day);
  }

  async toDecrypt(events: StoredEvent[]): Promise<DecryptionKey[]> {
    const days = events.map((event) => this.dayOf(event));
    const found = await this.store.findKeysFor(days);
    return days.map((day) => found.keyFor(day));
  }

  private dayOf(event: Pick<StoredEvent, 'type' | 'payload' | 'metadata'>): VendorMarketDay {
    return marketDayFrom(event.payload as MarketDaySnapshot, vendorIdFrom(event));
  }
}
