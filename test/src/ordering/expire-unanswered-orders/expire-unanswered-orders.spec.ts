import { Clock } from '@market-miam/common';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryUnansweredOrders, OrderBooks, UnansweredOrders } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { orderBookStream, orderPlaced } from '../order-events';

class ExpireUnansweredOrders {}

class ExpireUnansweredOrdersHandler {
  constructor(private readonly unanswered: UnansweredOrders, private readonly orderBooks: OrderBooks, private readonly clock: Clock) {}

  execute(_command: ExpireUnansweredOrders): Promise<void> {
    return Promise.resolve();
  }
}

describe('Expire Unanswered Orders', () => {
  let store: InMemoryEventStore;
  let unanswered: InMemoryUnansweredOrders;

  beforeEach(() => {
    store = new InMemoryEventStore();
    unanswered = new InMemoryUnansweredOrders();
  });

  const given = async (...history: DomainEvent[]): Promise<void> => {
    store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });
    const { vendorId, marketId, date, orderId, answerBy } = orderPlaced().payload;
    await unanswered.add({ vendorId, marketId, date, orderId, answerBy });
  };

  const expireAt = (now: string) =>
    new ExpireUnansweredOrdersHandler(unanswered, new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new ExpireUnansweredOrders());

  it('expires an order awaiting an answer past its answerBy', async () => {
    const { paymentId, accountId, answerBy } = orderPlaced().payload;
    await given(orderPlaced());

    await expireAt('2026-11-21T11:53:00.000Z');

    expect(answerBy).toBe('2026-11-21T11:52:00.000Z');
    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        type: 'OrderExpired',
        payload: {
          vendorId: 'vendor-id',
          marketId: 'market-id',
          date: '2026-11-21',
          orderId: 'order-id',
          paymentId,
          accountId,
          expiredAt: '2026-11-21T11:53:00.000Z',
        },
      }),
    ]);
  });
});
