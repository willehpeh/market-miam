import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { EndUncollectedOrdersHandler, InMemoryTradingDays, InMemoryUncollectedOrders, OrderBooks, OrderNotCollected, OrderPlaced } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { orderAccepted, orderBookStream, orderPlaced, paymentTaken } from '../order-events';

const orderNotCollected = (notCollectedAt: string): OrderNotCollected => {
  const { vendorId, orderId, marketId, date } = orderPlaced().payload;
  return { type: 'OrderNotCollected', payload: { vendorId, orderId, marketId, date, notCollectedAt }, version: 1 };
};

describe('End Uncollected Orders', () => {
  let store: InMemoryEventStore;
  let uncollected: InMemoryUncollectedOrders;
  let tradingDays: InMemoryTradingDays;

  beforeEach(() => {
    store = new InMemoryEventStore();
    uncollected = new InMemoryUncollectedOrders();
    tradingDays = new InMemoryTradingDays();
  });

  const given = async (placed: OrderPlaced, ...history: DomainEvent[]): Promise<void> => {
    store.seedWith(orderBookStream(), [placed, ...history], { vendorId: 'vendor-id' });
    const { vendorId, marketId, date, orderId } = placed.payload;
    await uncollected.add({ vendorId, marketId, date, orderId });
  };

  const endAt = (now: string) =>
    new EndUncollectedOrdersHandler(uncollected, tradingDays, new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute();

  it('records a paid order not collected as not collected once its day has ended', async () => {
    await given(orderPlaced(), orderAccepted(), paymentTaken());
    tradingDays.end();

    await endAt('2026-11-21T13:05:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderNotCollected('2026-11-21T13:05:00.000Z') }),
    ]);
  });
});
