import {
  DataEncryptionKeys,
  DataEncryptionKeyStore,
  DataKey,
  DecryptionKey,
  DomainEvent,
  ShreddedKey,
  StoredEvent,
} from '@market-miam/event-sourcing';
import { VendorMarketDaySnapshot } from '../order';

export class MarketDayKeys implements DataEncryptionKeys {
  constructor(private readonly store: DataEncryptionKeyStore) {}

  async toEncrypt(event: DomainEvent): Promise<DataKey> {
    return new DataKey(await this.store.getOrCreateKeyFor(this.nameOf(event)));
  }

  toDecrypt(events: StoredEvent[]): Promise<DecryptionKey[]> {
    const lookups = new Map<string, Promise<DecryptionKey>>();
    return Promise.all(
      events.map((event) => {
        const name = this.nameOf(event);
        let key = lookups.get(name);
        if (!key) {
          key = this.store.findKeyFor(name).then((material) => (material === null ? new ShreddedKey() : new DataKey(material)));
          lookups.set(name, key);
        }
        return key;
      }),
    );
  }

  private nameOf({ payload }: DomainEvent): string {
    const { vendorId, marketId, date } = payload as VendorMarketDaySnapshot;
    return [vendorId, marketId, date].join('/');
  }
}
