import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import {
  OrderAlreadyAcceptedError,
  OrderBooks,
  OrderClosedError,
  RefuseOrder,
  RefuseOrderHandler,
  UnknownOrderError,
} from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { dayClosedByHand, orderAccepted, orderBookStream, orderCancelled, orderExpired, orderNotPlaced, orderPlaced, orderRefused, orderRefusedByClosing } from '../order-events';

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
    given(orderPlaced());

    await refuseAt('2026-11-21T11:45:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderRefused({ refusedAt: '2026-11-21T11:45:00.000Z' }) }),
    ]);
  });

  it('refuses a refusal after the order’s answerBy as expired, recording nothing', async () => {
    given(orderPlaced({ answerBy: '2026-11-21T11:52:00.000Z' }));

    const refusal = refuseAt('2026-11-21T11:53:00.000Z');

    await expect(refusal).rejects.toThrow(OrderClosedError);
    await expect(refusal).rejects.toMatchObject({ reason: 'expired' });

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses to refuse an order the book didn’t place, recording nothing', async () => {
    given(orderNotPlaced());

    await expect(refuseAt('2026-11-21T11:45:00.000Z')).rejects.toThrow(UnknownOrderError);

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing when the vendor refuses an order already refused', async () => {
    given(orderPlaced(), orderRefused());

    await refuseAt('2026-11-21T11:46:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses to refuse an order already accepted, recording nothing', async () => {
    given(orderPlaced(), orderAccepted());

    await expect(refuseAt('2026-11-21T11:46:00.000Z')).rejects.toThrow(OrderAlreadyAcceptedError);

    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    ['cancelled', orderCancelled()],
    ['expired', orderExpired()],
  ])('refuses to refuse an order already %s, recording nothing', async (reason, ending) => {
    given(orderPlaced(), ending);

    const refusal = refuseAt('2026-11-21T11:46:00.000Z');

    await expect(refusal).rejects.toThrow(OrderClosedError);
    await expect(refusal).rejects.toMatchObject({ reason });
    expect(store.newEvents()).toEqual([]);
  });

  it('refuses to refuse an order refused by closing the day, recording nothing', async () => {
    given(orderPlaced(), dayClosedByHand(), orderRefusedByClosing());

    const refusal = refuseAt('2026-11-21T11:46:00.000Z');

    await expect(refusal).rejects.toThrow(OrderClosedError);
    await expect(refusal).rejects.toMatchObject({ reason: 'refused-by-closing' });
    expect(store.newEvents()).toEqual([]);
  });
});
