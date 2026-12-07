import {
  DataEncryptionKeys,
  DataEncryptionKeyStore,
  DataKey,
  DecryptionKey,
  DomainEvent,
  KeysForOneRead,
  StoredEvent,
} from '@market-miam/event-sourcing';
import { VendorMarketDay, VendorMarketDaySnapshot } from '../order';

export class MarketDayKeys implements DataEncryptionKeys {
  constructor(private readonly store: DataEncryptionKeyStore) {}

  async toEncrypt(event: DomainEvent): Promise<DataKey> {
    return new DataKey(await this.store.getOrCreateKeyFor(this.nameOf(event)));
  }

  toDecrypt(events: StoredEvent[]): Promise<DecryptionKey[]> {
    const keys = new KeysForOneRead(this.store);
    return Promise.all(events.map((event) => keys.named(this.nameOf(event))));
  }

  private nameOf({ payload }: DomainEvent): string {
    return VendorMarketDay.from(payload as VendorMarketDaySnapshot).id();
  }
}
