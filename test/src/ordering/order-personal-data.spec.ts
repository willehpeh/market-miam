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
  let keys: InMemoryDataEncryptionKeyStore;
  let inner: InMemoryEventStore;
  let store: ShreddingEventStore;

  beforeEach(async () => {
    keys = new InMemoryDataEncryptionKeyStore();
    inner = new InMemoryEventStore();
    store = new ShreddingEventStore(inner, new PersonalDataEncryption(orderPersonalDataFields, new MarketDayKeys(keys)));
    await store.append(orderBookStream(), [orderPlaced({ customerName: 'Marie' })], 0, { vendorId: 'vendor-id' });
  });

  const customerName = async (): Promise<unknown> => (await store.load(orderBookStream()))[0].payload['customerName'];

  it('encrypts the customer’s name under its market day’s key', async () => {
    const [atRest] = await inner.load(orderBookStream());
    const whileTheKeyLives = await customerName();
    await keys.shred('vendor-id/market-id/2026-11-21');
    const onceShredded = await customerName();

    expect(atRest.payload['customerName']).toMatch(/^enc:v2:/);
    expect(whileTheKeyLives).toBe('Marie');
    expect(onceShredded).toBe(SHREDDED);
  });

  it('shreds the market day’s key at midnight, Paris time, at the end of its date', async () => {
    await keys.shredDue(new Date('2026-11-21T22:59:59.999Z'));
    const justBeforeMidnight = await customerName();
    await keys.shredDue(new Date('2026-11-21T23:00:00.000Z'));
    const atMidnight = await customerName();

    expect(justBeforeMidnight).toBe('Marie');
    expect(atMidnight).toBe(SHREDDED);
  });
});
