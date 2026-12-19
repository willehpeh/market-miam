import { InMemoryEventStore, PersonalDataEncryption, SHREDDED, ShreddingEventStore } from '@market-miam/event-sourcing';
import {
  CustomerDetailsErasures,
  EraseCustomerDetailsHandler,
  InMemoryMarketDayKeyStore,
  MarketDayKeys,
  MarketDayOverError,
  orderPersonalDataFields,
} from '@market-miam/ordering';
import { clockAt } from '../clock-at';
import { orderBookStream, orderNotPlaced, orderPlaced, paymentTaken } from './order-events';

describe('Order personal data', () => {
  let keys: InMemoryMarketDayKeyStore;
  let inner: InMemoryEventStore;
  let store: ShreddingEventStore;

  beforeEach(async () => {
    keys = new InMemoryMarketDayKeyStore();
    inner = new InMemoryEventStore();
    store = new ShreddingEventStore(inner, new PersonalDataEncryption(orderPersonalDataFields, new MarketDayKeys(keys, clockAt('2026-11-21'))));
    await store.append(orderBookStream(), [orderPlaced({ customerName: 'Marie' })], 0, { vendorId: 'vendor-id' });
  });

  const atRest = async (field: string): Promise<unknown> => (await inner.load(orderBookStream()))[0].payload[field];
  const readBack = async (field: string): Promise<unknown> => (await store.load(orderBookStream()))[0].payload[field];

  it('encrypts the customer’s name at rest, and decrypts it on reading', async () => {
    expect(await atRest('customerName')).toMatch(/^enc:v2:/);
    expect(await readBack('customerName')).toBe('Marie');
  });

  it('encrypts the customer’s email at rest, and decrypts it on reading', async () => {
    expect(await atRest('customerEmail')).toMatch(/^enc:v2:/);
    expect(await readBack('customerEmail')).toBe('customer@example.test');
  });

  it('encrypts the customer’s code at rest, and decrypts it on reading', async () => {
    await store.append(orderBookStream(), [paymentTaken({ code: '123456' })], 1, { vendorId: 'vendor-id' });

    expect((await inner.load(orderBookStream()))[1].payload['code']).toMatch(/^enc:v2:/);
    expect((await store.load(orderBookStream()))[1].payload['code']).toBe('123456');
  });

  it('encrypts the email of an order not placed at rest, and decrypts it on reading', async () => {
    await store.append(orderBookStream(), [orderNotPlaced({ orderId: 'not-placed-order-id' })], 1, { vendorId: 'vendor-id' });

    expect((await inner.load(orderBookStream()))[1].payload['customerEmail']).toMatch(/^enc:v2:/);
    expect((await store.load(orderBookStream()))[1].payload['customerEmail']).toBe('customer@example.test');
  });

  it('erases a market day’s customer details on the first sweep after its date', async () => {
    const sweepAt = (now: string) => new EraseCustomerDetailsHandler(keys, clockAt('2026-11-21', now), new CustomerDetailsErasures(inner)).execute();

    await sweepAt('2026-11-21T22:59:59.999Z');
    const justBeforeMidnight = await readBack('customerEmail');
    await sweepAt('2026-11-21T23:00:00.000Z');
    const atMidnight = await readBack('customerEmail');

    expect(justBeforeMidnight).toBe('customer@example.test');
    expect(atMidnight).toBe(SHREDDED);
  });

  it('refuses to encrypt an order’s personal data for a market day before today', async () => {
    const afterMidnight = new ShreddingEventStore(
      inner,
      new PersonalDataEncryption(orderPersonalDataFields, new MarketDayKeys(keys, clockAt('2026-11-21', '2026-11-21T23:00:00.000Z'))),
    );

    await expect(
      afterMidnight.append(orderBookStream(), [orderPlaced({ number: 2 })], 1, { vendorId: 'vendor-id' }),
    ).rejects.toThrow(MarketDayOverError);
    expect(await inner.load(orderBookStream())).toHaveLength(1);
  });
});
