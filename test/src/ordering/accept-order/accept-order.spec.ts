import { DomainError } from '@market-miam/common';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { AcceptOrder, AcceptOrderHandler, LateAnswerError, OrderBooks } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { orderAccepted, orderBookStream, orderPlaced } from '../order-events';

class UnknownOrderError extends DomainError {
  override readonly name = 'UnknownOrderError';
}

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
      expect.objectContaining({ streamId: orderBookStream(), ...orderAccepted({ acceptedAt: '2026-11-21T11:45:00.000Z' }) }),
    ]);
  });

  it('refuses an acceptance after the order’s answerBy, recording nothing', async () => {
    given(orderPlaced({ answerBy: '2026-11-21T11:52:00.000Z' }));

    await expect(acceptAt('2026-11-21T11:53:00.000Z')).rejects.toThrow(LateAnswerError);

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses to accept an order the book doesn’t hold, recording nothing', async () => {
    given(orderPlaced());

    await expect(acceptAt('2026-11-21T11:45:00.000Z', 'another-order-id')).rejects.toThrow(UnknownOrderError);

    expect(store.newEvents()).toEqual([]);
  });
});
