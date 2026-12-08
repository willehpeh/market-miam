import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, PollingSubscription } from '@market-miam/event-sourcing';
import { InMemoryOrderListViews, OrderListProjection } from '@market-miam/ordering';
import { orderBookStream, orderPlaced, orderRefused } from '../order-events';
import { vendorMarketDay } from './test-data';

describe('OrderList', () => {
  let store: InMemoryEventStore;
  let views: InMemoryOrderListViews;
  let subscription: PollingSubscription;

  const given = (...history: DomainEvent[]): void =>
    store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  beforeEach(() => {
    store = new InMemoryEventStore();
    views = new InMemoryOrderListViews();
    subscription = new PollingSubscription(store, new OrderListProjection(views), new InMemoryCheckpoint('order-list'));
  });

  it('lists a placed order in its day, received at its time in Paris, awaiting the vendor’s answer', async () => {
    given(orderPlaced());

    await subscription.poll();

    expect(await views.forMarketDay(vendorMarketDay('vendor-id', 'market-id', '2026-11-21'))).toEqual([
      {
        number: 1,
        lines: [
          { name: 'Dish', quantity: 2 },
          { name: 'Another dish · Small', quantity: 1 },
        ],
        total: 3400,
        receivedAt: '12:42',
        status: 'awaiting-answer',
      },
    ]);
  });

  it('lists an order with the name its customer gave', async () => {
    given(orderPlaced({ customerName: 'Marie' }));

    await subscription.poll();

    expect(await views.forMarketDay(vendorMarketDay('vendor-id', 'market-id', '2026-11-21'))).toEqual([
      expect.objectContaining({ number: 1, customerName: 'Marie' }),
    ]);
  });

  it('leaves a refused order off the list', async () => {
    given(orderRefused());

    await subscription.poll();

    expect(await views.forMarketDay(vendorMarketDay('vendor-id', 'market-id', '2026-11-21'))).toEqual([]);
  });
});
