import { Clock } from '@market-miam/common';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { OrderBooks } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { orderBookStream, orderPlaced } from '../order-events';

class RefuseOrder {
  constructor(readonly vendorId: string, readonly marketId: string, readonly date: string, readonly orderId: string) {}
}

class RefuseOrderHandler {
  constructor(private readonly orderBooks: OrderBooks, private readonly clock: Clock) {}

  execute(_command: RefuseOrder): Promise<void> {
    return Promise.resolve();
  }
}

describe('Refuse Order', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const refuseAt = (now: string, orderId = 'order-id') =>
    new RefuseOrderHandler(new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new RefuseOrder('vendor-id', 'market-id', '2026-11-21', orderId));

  it('refuses an order awaiting the vendor’s answer', async () => {
    const { paymentId, accountId } = orderPlaced().payload;
    given(orderPlaced());

    await refuseAt('2026-11-21T11:45:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        type: 'OrderRefused',
        payload: {
          vendorId: 'vendor-id',
          marketId: 'market-id',
          date: '2026-11-21',
          orderId: 'order-id',
          paymentId,
          accountId,
          refusedAt: '2026-11-21T11:45:00.000Z',
        },
      }),
    ]);
  });
});
