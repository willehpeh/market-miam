import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, PollingSubscription } from '@market-miam/event-sourcing';
import { InMemoryUncollectedOrders, UncollectedOrdersProjection, VendorMarketDay } from '@market-miam/ordering';
import {
  orderAccepted,
  orderBookStream,
  orderCollected,
  orderCollectedWithoutCode,
  orderForfeitedByVendor,
  orderNotCollected,
  orderPlaced,
  orderRefundedInFull,
  paymentDisputed,
  paymentRefunded,
  paymentTaken,
} from '../order-events';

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

  it.each([
    ['collected with its code', orderCollected()],
    ['collected without its code', orderCollectedWithoutCode()],
    ['not collected', orderNotCollected()],
    ['forfeited by the vendor', orderForfeitedByVendor()],
    ['disputed', paymentDisputed()],
    ['refunded in full', orderRefundedInFull()],
  ])('drops an order once %s', async (_, ending) => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), ending);

    await subscription.poll();

    expect(await orders.days()).toEqual([]);
  });

  it('keeps an order refunded in part', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), paymentRefunded({ amount: 500 }));

    await subscription.poll();

    expect(await orders.days()).toEqual([VendorMarketDay.from({ vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21' })]);
  });
});
