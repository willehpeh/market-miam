import { InMemoryEventStore, PersonalDataEncryption, ShreddingEventStore } from '@market-miam/event-sourcing';
import { InMemoryMarketDayKeyStore, MarketDayKeys, orderPersonalDataFields } from '@market-miam/ordering';
import { orderBookStream, orderPlaced } from './order-events';

describe('Order personal data', () => {
  let keys: InMemoryMarketDayKeyStore;
  let inner: InMemoryEventStore;
  let store: ShreddingEventStore;

  beforeEach(async () => {
    keys = new InMemoryMarketDayKeyStore();
    inner = new InMemoryEventStore();
    store = new ShreddingEventStore(inner, new PersonalDataEncryption(orderPersonalDataFields, new MarketDayKeys(keys)));
    await store.append(orderBookStream(), [orderPlaced({ customerName: 'Marie' })], 0, { vendorId: 'vendor-id' });
  });

  const customerName = async (): Promise<unknown> => (await store.load(orderBookStream()))[0].payload['customerName'];

  it('encrypts the customer’s name at rest, and decrypts it on reading', async () => {
    const [atRest] = await inner.load(orderBookStream());

    expect(atRest.payload['customerName']).toMatch(/^enc:v2:/);
    expect(await customerName()).toBe('Marie');
  });
});
