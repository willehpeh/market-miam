import {
  InMemoryDataEncryptionKeyStore,
  InMemoryEventStore,
  PersonalDataEncryption,
  SHREDDED,
  ShreddingEventStore,
} from '@market-miam/event-sourcing';
import { MarketDayKeys, orderPersonalDataFields } from '@market-miam/ordering';
import { orderBookStream, orderPlaced } from './order-events';

describe('Order personal data', () => {
  it('encrypts the customer’s name under its market day’s key', async () => {
    const keys = new InMemoryDataEncryptionKeyStore();
    const inner = new InMemoryEventStore();
    const store = new ShreddingEventStore(inner, new PersonalDataEncryption(orderPersonalDataFields, new MarketDayKeys(keys)));
    await store.append(orderBookStream(), [orderPlaced({ customerName: 'Marie' })], 0, { vendorId: 'vendor-id' });

    const [atRest] = await inner.load(orderBookStream());
    const [whileTheKeyLives] = await store.load(orderBookStream());
    await keys.shred('vendor-id/market-id/2026-11-21');
    const [onceShredded] = await store.load(orderBookStream());

    expect(atRest.payload['customerName']).toMatch(/^enc:v2:/);
    expect(whileTheKeyLives.payload['customerName']).toBe('Marie');
    expect(onceShredded.payload['customerName']).toBe(SHREDDED);
  });
});
