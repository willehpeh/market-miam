import { Instant } from '@market-miam/common';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { OrderBooks, RecordDayClosedByHand, RecordDayClosedByHandHandler, VendorMarketDay } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import {
  dayClosedByHand,
  holdReleased,
  orderAccepted,
  orderBookStream,
  orderCancelled,
  orderExpired,
  orderNotPlaced,
  orderPlaced,
  orderRefused,
  orderRefusedByClosing,
  orderWithdrawn,
  paymentCapturedByHand,
  paymentTaken,
} from '../order-events';

type DayReopened = DomainEvent<'DayReopened', {
  vendorId: string;
  marketId: string;
  date: string;
  reopenedAt: string;
}>;

const dayReopened = (reopenedAt: string): DayReopened => {
  const { vendorId, marketId, date } = orderPlaced().payload;
  return { type: 'DayReopened', payload: { vendorId, marketId, date, reopenedAt }, version: 1 };
};

describe('Record Day Closed By Hand', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const closeAt = (closedAt: string) =>
    new RecordDayClosedByHandHandler(new OrderBooks(new VendorScopedEvents(store))).execute(
      new RecordDayClosedByHand(
        VendorMarketDay.from({ vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21' }),
        new Instant(closedAt),
      ),
    );

  it('records the day closed by hand, then refuses each order awaiting an answer by closing', async () => {
    given(
      orderPlaced(),
      orderPlaced({ orderId: 'second-order-id', paymentId: 'pi_test_2', number: 2 }),
    );

    await closeAt('2026-11-21T11:45:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...dayClosedByHand({ closedAt: '2026-11-21T11:45:00.000Z' }) }),
      expect.objectContaining({ streamId: orderBookStream(), ...orderRefusedByClosing({ refusedAt: '2026-11-21T11:45:00.000Z' }) }),
      expect.objectContaining({
        streamId: orderBookStream(),
        ...orderRefusedByClosing({ orderId: 'second-order-id', paymentId: 'pi_test_2', refusedAt: '2026-11-21T11:45:00.000Z' }),
      }),
    ]);
  });

  it.each([
    ['accepted', [orderPlaced(), orderAccepted()], '2026-11-21T11:50:00.000Z'],
    ['paid', [orderPlaced(), orderAccepted(), paymentTaken()], '2026-11-21T11:50:00.000Z'],
    ['refused', [orderPlaced(), orderRefused()], '2026-11-21T11:50:00.000Z'],
    ['cancelled', [orderPlaced(), orderCancelled()], '2026-11-21T11:50:00.000Z'],
    ['expired', [orderPlaced(), orderExpired()], '2026-11-21T11:55:00.000Z'],
    ['withdrawn', [orderPlaced(), orderWithdrawn()], '2026-11-21T11:50:00.000Z'],
    ['released', [orderPlaced(), holdReleased()], '2026-11-21T11:50:00.000Z'],
    ['captured by hand', [orderPlaced(), paymentCapturedByHand()], '2026-11-21T11:50:00.000Z'],
    ['past its answer time', [orderPlaced()], '2026-11-21T11:53:00.000Z'],
  ])('records only the day closed by hand when its one order is %s', async (_, history, closedAt) => {
    given(...history);

    await closeAt(closedAt);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...dayClosedByHand({ closedAt }) }),
    ]);
  });

  it.each([
    ['that is empty', []],
    ['holding only an order not placed', [orderNotPlaced()]],
  ])('records nothing for a book %s', async (_, history) => {
    given(...history);

    await closeAt('2026-11-21T11:45:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing for a day already closed by hand', async () => {
    given(orderPlaced(), dayClosedByHand(), orderRefusedByClosing());

    await closeAt('2026-11-21T11:47:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it('closes again after a reopen, refusing the orders then awaiting an answer', async () => {
    given(
      orderPlaced(),
      dayClosedByHand({ closedAt: '2026-11-21T11:45:00.000Z' }),
      orderRefusedByClosing({ refusedAt: '2026-11-21T11:45:00.000Z' }),
      dayReopened('2026-11-21T11:47:00.000Z'),
      orderPlaced({
        orderId: 'second-order-id',
        paymentId: 'pi_test_2',
        number: 2,
        placedAt: '2026-11-21T11:48:00.000Z',
        answerBy: '2026-11-21T11:58:00.000Z',
      }),
    );

    await closeAt('2026-11-21T11:50:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...dayClosedByHand({ closedAt: '2026-11-21T11:50:00.000Z' }) }),
      expect.objectContaining({
        streamId: orderBookStream(),
        ...orderRefusedByClosing({ orderId: 'second-order-id', paymentId: 'pi_test_2', refusedAt: '2026-11-21T11:50:00.000Z' }),
      }),
    ]);
  });
});
