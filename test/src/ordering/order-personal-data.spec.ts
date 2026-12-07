import {
  DataEncryptionKeys,
  DataEncryptionKeyStore,
  DataKey,
  DecryptionKey,
  InMemoryDataEncryptionKeyStore,
  InMemoryEventStore,
  PersonalDataEncryption,
  PiiFields,
  SHREDDED,
  ShreddingEventStore,
} from '@market-miam/event-sourcing';
import { orderBookStream, orderPlaced } from './order-events';

const orderPiiFields: PiiFields = {};

class MarketDayKeys implements DataEncryptionKeys {
  constructor(readonly store: DataEncryptionKeyStore) {}

  toEncrypt(): Promise<DataKey> {
    throw new Error('MarketDayKeys: not built');
  }

  toDecrypt(): Promise<DecryptionKey[]> {
    return Promise.resolve([]);
  }
}

describe('Order personal data', () => {
  it('encrypts the customer’s name under its market day’s key', async () => {
    const keys = new InMemoryDataEncryptionKeyStore();
    const store = new ShreddingEventStore(
      new InMemoryEventStore(),
      new PersonalDataEncryption(orderPiiFields, new MarketDayKeys(keys)),
    );
    await store.append(orderBookStream(), [orderPlaced({ customerName: 'Marie' })], 0, { vendorId: 'vendor-id' });

    await keys.shred('vendor-id/market-id/2026-11-21');

    const [placed] = await store.load(orderBookStream());
    expect(placed.payload['customerName']).toBe(SHREDDED);
  });
});
