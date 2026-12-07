import {
  DataEncryptionKeys,
  DataEncryptionKeyStore,
  DataKey,
  DecryptionKey,
  decryptionKeyFrom,
  DomainEvent,
  StoredEvent,
} from '@market-miam/event-sourcing';
import { VendorMarketDay, VendorMarketDaySnapshot } from '../order';

export class MarketDayKeys implements DataEncryptionKeys {
  constructor(private readonly store: DataEncryptionKeyStore) {}

  async toEncrypt(event: DomainEvent): Promise<DataKey> {
    return new DataKey(await this.store.getOrCreateKeyFor(this.nameOf(event)));
  }

  async toDecrypt(events: StoredEvent[]): Promise<DecryptionKey[]> {
    const names = events.map((event) => this.nameOf(event));
    const found = await this.store.findKeysFor(names);
    return names.map((name) => decryptionKeyFrom(found.get(name)));
  }

  private nameOf({ payload }: DomainEvent): string {
    return VendorMarketDay.from(payload as VendorMarketDaySnapshot).id();
  }
}
