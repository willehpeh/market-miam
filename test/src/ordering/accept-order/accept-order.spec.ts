import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { AcceptOrder, AcceptOrderHandler, OrderBooks } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { orderBookStream, orderPlaced } from '../order-events';

describe('Accept Order', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const acceptAt = (now: string, orderId = 'order-id') =>
    new AcceptOrderHandler(new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new AcceptOrder('vendor-id', 'market-id', '2026-11-21', orderId));

  it('accepts an order awaiting the vendor’s answer', async () => {
    given(orderPlaced());

    await acceptAt('2026-11-21T11:45:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        type: 'OrderAccepted',
        payload: { vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21', orderId: 'order-id', acceptedAt: '2026-11-21T11:45:00.000Z' },
      }),
    ]);
  });
});
