import { InMemoryDataKeys, InMemoryEventStore, PiiFields, ShreddingEventStore } from '@market-miam/event-sourcing';
import { orderBookStream, orderPlaced } from './order-events';

const orderPiiFields: PiiFields = {};

describe('orderPiiFields', () => {
  it('encrypts the customer’s name of OrderPlaced at rest', async () => {
    const inner = new InMemoryEventStore();
    const store = new ShreddingEventStore(inner, new InMemoryDataKeys(), orderPiiFields, 'vendorId');

    await store.append(orderBookStream(), [orderPlaced({ customerName: 'Marie' })], 0, { vendorId: 'vendor-id' });

    const [atRest] = await inner.load(orderBookStream());
    expect(atRest.payload['customerName']).toMatch(/^enc:v2:/);
  });
});
