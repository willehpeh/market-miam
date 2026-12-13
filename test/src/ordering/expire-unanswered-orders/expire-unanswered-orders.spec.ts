import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { ExpireUnansweredOrdersHandler, InMemoryUnansweredOrders, OrderBooks, OrderPlaced } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { orderBookStream, orderExpired, orderPlaced } from '../order-events';

describe('Expire Unanswered Orders', () => {
  let store: InMemoryEventStore;
  let unanswered: InMemoryUnansweredOrders;

  beforeEach(() => {
    store = new InMemoryEventStore();
    unanswered = new InMemoryUnansweredOrders();
  });

  const given = async (placed: OrderPlaced, ...history: DomainEvent[]): Promise<void> => {
    store.seedWith(orderBookStream(), [placed, ...history], { vendorId: 'vendor-id' });
    const { vendorId, marketId, date, orderId, answerBy } = placed.payload;
    await unanswered.add({ vendorId, marketId, date, orderId, answerBy });
  };

  const expireAt = (now: string) =>
    new ExpireUnansweredOrdersHandler(unanswered, new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute();

  it('expires an order awaiting an answer past its answerBy', async () => {
    await given(orderPlaced({ answerBy: '2026-11-21T11:52:00.000Z' }));

    await expireAt('2026-11-21T11:53:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderExpired({ expiredAt: '2026-11-21T11:53:00.000Z' }) }),
    ]);
  });

  it('leaves an order whose answerBy hasn’t passed', async () => {
    await given(orderPlaced({ answerBy: '2026-11-21T11:52:00.000Z' }));

    await expireAt('2026-11-21T11:52:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });
});
