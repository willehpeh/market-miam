import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { CancelOrder, CancelOrderHandler, OrderBooks } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { orderBookStream, orderCancelled, orderPlaced } from '../order-events';

describe('Cancel Order', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const cancelAt = (now: string) =>
    new CancelOrderHandler(new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new CancelOrder('vendor-id', 'market-id', '2026-11-21', 'order-id'));

  it('cancels an order awaiting the vendor’s answer', async () => {
    given(orderPlaced());

    await cancelAt('2026-11-21T11:45:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderCancelled({ cancelledAt: '2026-11-21T11:45:00.000Z' }) }),
    ]);
  });
});
