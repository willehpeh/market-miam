import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { AcceptOrder, AcceptOrderHandler, OrderBooks, OrderClosedError, UnknownOrderError } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { dayClosedByHand, holdReleased, orderAccepted, orderBookStream, orderCancelled, orderExpired, orderNotPlaced, orderPlaced, orderRefusedByClosing, orderWithdrawn, paymentCapturedByHand, orderReleased, orderCapturedByHand, orderRefusedForSoldOutDish } from '../order-events';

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

  it('names the order’s payment with the acceptance, for its capture', async () => {
    const { paymentId, accountId } = orderPlaced().payload;
    given(orderPlaced());

    await acceptAt('2026-11-21T11:45:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        ...orderAccepted({ acceptedAt: '2026-11-21T11:45:00.000Z', paymentId, accountId }),
      }),
    ]);
  });

  it('refuses an acceptance after the order’s answerBy as expired, recording nothing', async () => {
    given(orderPlaced({ answerBy: '2026-11-21T11:52:00.000Z' }));

    const acceptance = acceptAt('2026-11-21T11:53:00.000Z');

    await expect(acceptance).rejects.toThrow(OrderClosedError);
    await expect(acceptance).rejects.toMatchObject({ reason: 'expired' });

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses to accept an order not in the book, recording nothing', async () => {
    given(orderPlaced());

    await expect(acceptAt('2026-11-21T11:45:00.000Z', 'another-order-id')).rejects.toThrow(UnknownOrderError);

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses to accept an order the book did not place, recording nothing', async () => {
    given(orderNotPlaced());

    await expect(acceptAt('2026-11-21T11:45:00.000Z')).rejects.toThrow(UnknownOrderError);

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing when the vendor accepts an order already accepted', async () => {
    given(orderPlaced(), orderAccepted());

    await acceptAt('2026-11-21T11:46:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    ['refused', orderRefusedForSoldOutDish()],
    ['cancelled', orderCancelled()],
    ['expired', orderExpired()],
    ['withdrawn', orderWithdrawn()],
  ])('refuses to accept an order already %s, recording nothing', async (reason, ending) => {
    given(orderPlaced(), ending);

    const acceptance = acceptAt('2026-11-21T11:46:00.000Z');

    await expect(acceptance).rejects.toThrow(OrderClosedError);
    await expect(acceptance).rejects.toMatchObject({ reason });
    expect(store.newEvents()).toEqual([]);
  });

  it('refuses to accept an order whose hold was released, recording nothing', async () => {
    given(orderPlaced(), holdReleased(), orderReleased());

    const acceptance = acceptAt('2026-11-21T11:46:00.000Z');

    await expect(acceptance).rejects.toThrow(OrderClosedError);
    await expect(acceptance).rejects.toMatchObject({ reason: 'released' });
    expect(store.newEvents()).toEqual([]);
  });

  it('refuses to accept an order whose payment was captured by hand, recording nothing', async () => {
    given(orderPlaced(), paymentCapturedByHand(), orderCapturedByHand());

    const acceptance = acceptAt('2026-11-21T11:46:00.000Z');

    await expect(acceptance).rejects.toThrow(OrderClosedError);
    await expect(acceptance).rejects.toMatchObject({ reason: 'captured-by-hand' });
    expect(store.newEvents()).toEqual([]);
  });

  it('refuses to accept an order refused by closing the day, recording nothing', async () => {
    given(orderPlaced(), dayClosedByHand(), orderRefusedByClosing());

    const acceptance = acceptAt('2026-11-21T11:46:00.000Z');

    await expect(acceptance).rejects.toThrow(OrderClosedError);
    await expect(acceptance).rejects.toMatchObject({ reason: 'refused-by-closing' });
    expect(store.newEvents()).toEqual([]);
  });
});
