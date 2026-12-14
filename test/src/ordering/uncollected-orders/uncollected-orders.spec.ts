import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, PollingSubscription } from '@market-miam/event-sourcing';
import { InMemoryUncollectedOrders, UncollectedOrdersProjection, VendorMarketDay } from '@market-miam/ordering';
import { orderAccepted, orderBookStream, orderPlaced, paymentTaken } from '../order-events';

describe('Uncollected orders', () => {
  let store: InMemoryEventStore;
  let orders: InMemoryUncollectedOrders;
  let subscription: PollingSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    orders = new InMemoryUncollectedOrders();
    subscription = new PollingSubscription(store, new UncollectedOrdersProjection(orders), new InMemoryCheckpoint('uncollected-orders'));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  it('lists the day of an order once paid', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken());

    await subscription.poll();

    expect(await orders.days()).toEqual([VendorMarketDay.from({ vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21' })]);
  });
});
