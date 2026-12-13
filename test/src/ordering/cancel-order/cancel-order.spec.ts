import { DomainError } from '@market-miam/common';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { CancelOrder, CancelOrderHandler, LateAnswerError, OrderAlreadyAcceptedError, OrderBooks } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { orderAccepted, orderBookStream, orderCancelled, orderPlaced, orderRefused } from '../order-events';

class OrderClosedError extends DomainError {
  override readonly name = 'OrderClosedError';

  constructor(readonly reason: string) {
    super(`The order is ${reason}`);
  }
}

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

  it('refuses a cancellation once the vendor’s acceptance has reached us, recording nothing', async () => {
    given(orderPlaced(), orderAccepted());

    await expect(cancelAt('2026-11-21T11:46:00.000Z')).rejects.toThrow(OrderAlreadyAcceptedError);

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses a cancellation after the order’s answerBy, recording nothing', async () => {
    given(orderPlaced({ answerBy: '2026-11-21T11:52:00.000Z' }));

    await expect(cancelAt('2026-11-21T11:53:00.000Z')).rejects.toThrow(LateAnswerError);

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing when the customer cancels again', async () => {
    given(orderPlaced(), orderCancelled());

    await cancelAt('2026-11-21T11:46:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses to cancel an order the vendor refused, recording nothing', async () => {
    given(orderPlaced(), orderRefused());

    const cancellation = cancelAt('2026-11-21T11:46:00.000Z');

    await expect(cancellation).rejects.toThrow(OrderClosedError);
    await expect(cancellation).rejects.toMatchObject({ reason: 'refused' });

    expect(store.newEvents()).toEqual([]);
  });
});
