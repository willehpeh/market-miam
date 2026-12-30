import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { HandOverWithoutCode, HandOverWithoutCodeHandler, OrderBooks, OrderClosedError, OrderNotPaidError, UnknownOrderError } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import {
  holdReleased,
  orderAccepted,
  orderBookStream,
  orderCancelled,
  orderCapturedByHand,
  orderCollected,
  orderCollectedWithoutCode,
  orderDisputed,
  orderExpired,
  orderForfeitedByVendor,
  orderNotCollected,
  orderNotPlaced,
  orderPlaced,
  orderRefundedInFull,
  orderReleased,
  orderWithdrawn,
  paymentCapturedByHand,
  paymentDisputed,
  paymentRefunded,
  paymentTaken,
  orderRefusedForSoldOutDish
} from '../order-events';

describe('Hand Over Without Code', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const handOverAt = (now: string, orderId = 'order-id') =>
    new HandOverWithoutCodeHandler(new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new HandOverWithoutCode('vendor-id', 'market-id', '2026-11-21', orderId));

  it('records a paid order collected without its code', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken());

    await handOverAt('2026-11-21T11:50:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderCollectedWithoutCode({ collectedAt: '2026-11-21T11:50:00.000Z' }) }),
    ]);
  });

  it.each([
    ['with its code', orderCollected()],
    ['without it', orderCollectedWithoutCode()],
  ])('records nothing for an order already collected %s', async (_way, collection) => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), collection);

    await handOverAt('2026-11-21T11:55:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    ['awaiting an answer', []],
    ['accepted', [orderAccepted()]],
    ['refused', [orderRefusedForSoldOutDish()]],
    ['cancelled', [orderCancelled()]],
    ['expired', [orderExpired()]],
    ['withdrawn', [orderWithdrawn()]],
    ['whose hold was released', [holdReleased(), orderReleased()]],
    ['whose payment was captured by hand', [paymentCapturedByHand(), orderCapturedByHand()]],
  ])('refuses an order %s, as not paid, recording nothing', async (_state, history) => {
    given(orderPlaced(), ...history);

    await expect(handOverAt('2026-11-21T11:50:00.000Z')).rejects.toThrow(OrderNotPaidError);

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses an order not in the book, recording nothing', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken());

    await expect(handOverAt('2026-11-21T11:50:00.000Z', 'another-order-id')).rejects.toThrow(UnknownOrderError);

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses an order the book did not place, recording nothing', async () => {
    given(orderNotPlaced());

    await expect(handOverAt('2026-11-21T11:50:00.000Z')).rejects.toThrow(UnknownOrderError);

    expect(store.newEvents()).toEqual([]);
  });

  it('records a no-show collected late without its code', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), orderNotCollected());

    await handOverAt('2026-11-21T13:20:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderCollectedWithoutCode({ collectedAt: '2026-11-21T13:20:00.000Z' }) }),
    ]);
  });

  it('refuses a forfeited order, recording nothing', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), orderForfeitedByVendor());

    const handOver = handOverAt('2026-11-21T13:20:00.000Z');

    await expect(handOver).rejects.toThrow(OrderClosedError);
    await expect(handOver).rejects.toMatchObject({ reason: 'forfeited' });
    expect(store.newEvents()).toEqual([]);
  });

  it('refuses an order refunded in full, recording nothing', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), paymentRefunded(), orderRefundedInFull());

    const handOver = handOverAt('2026-11-21T13:20:00.000Z');

    await expect(handOver).rejects.toThrow(OrderClosedError);
    await expect(handOver).rejects.toMatchObject({ reason: 'refunded' });
    expect(store.newEvents()).toEqual([]);
  });

  it('refuses an order disputed before collection, recording nothing', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), paymentDisputed(), orderDisputed());

    const handOver = handOverAt('2026-11-21T13:20:00.000Z');

    await expect(handOver).rejects.toThrow(OrderClosedError);
    await expect(handOver).rejects.toMatchObject({ reason: 'disputed' });
    expect(store.newEvents()).toEqual([]);
  });
});
