import { EmptyValueError } from '@market-miam/common';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { EndUncollectedOrdersHandler, InMemoryTradingDays, InMemoryUncollectedOrders, OrderBooks, OrderPlaced, UnknownOrderError, VendorMarketDay } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { dayClosedByHand, dayReopened, orderAccepted, orderBookStream, orderCollected, orderCollectedWithoutCode, orderDisputed, orderForfeitedByVendor, orderNotCollected, orderPlaced, orderRefundedInFull, paymentTaken } from '../order-events';

describe('End Uncollected Orders', () => {
  const vendorId = 'vendor-id';
  let store: InMemoryEventStore;
  let uncollected: InMemoryUncollectedOrders;
  let tradingDays: InMemoryTradingDays;

  beforeEach(() => {
    store = new InMemoryEventStore();
    uncollected = new InMemoryUncollectedOrders();
    tradingDays = new InMemoryTradingDays();
  });

  const given = async (placed: OrderPlaced, ...history: DomainEvent[]): Promise<void> => {
    store.seedWith(orderBookStream(), [placed, ...history], { vendorId });
    const { marketId, date, orderId } = placed.payload;
    await uncollected.add({ vendorId, marketId, date, orderId });
  };

  const endAt = (now: string) =>
    new EndUncollectedOrdersHandler(uncollected, tradingDays, new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute();

  it('records a paid order not collected as not collected once its day has ended', async () => {
    await given(orderPlaced(), orderAccepted(), paymentTaken());
    tradingDays.end();

    await endAt('2026-11-21T13:05:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderNotCollected({ notCollectedAt: '2026-11-21T13:05:00.000Z' }) }),
    ]);
  });

  it('records it forfeited by the vendor when the day was closed by hand and not reopened', async () => {
    await given(orderPlaced(), orderAccepted(), paymentTaken(), dayClosedByHand({ closedAt: '2026-11-21T11:50:00.000Z' }));
    tradingDays.end();

    await endAt('2026-11-21T13:05:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderForfeitedByVendor({ forfeitedAt: '2026-11-21T13:05:00.000Z' }) }),
    ]);
  });

  it('records it not collected when the day was closed by hand, then reopened', async () => {
    await given(
      orderPlaced(),
      orderAccepted(),
      paymentTaken(),
      dayClosedByHand({ closedAt: '2026-11-21T11:50:00.000Z' }),
      dayReopened({ reopenedAt: '2026-11-21T11:55:00.000Z' }),
    );
    tradingDays.end();

    await endAt('2026-11-21T13:05:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderNotCollected({ notCollectedAt: '2026-11-21T13:05:00.000Z' }) }),
    ]);
  });

  it('records nothing while the day hasn’t ended', async () => {
    await given(orderPlaced(), orderAccepted(), paymentTaken());

    await endAt('2026-11-21T12:30:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    ['with its code', orderCollected()],
    ['without its code', orderCollectedWithoutCode()],
  ])('records nothing for an order collected %s', async (_, collection) => {
    await given(orderPlaced(), orderAccepted(), paymentTaken(), collection);
    tradingDays.end();

    await endAt('2026-11-21T13:05:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it('forfeits paid orders not collected on a day the vendor is no longer scheduled on', async () => {
    await given(orderPlaced(), orderAccepted(), paymentTaken());
    tradingDays.unschedule();

    await endAt('2026-11-21T12:30:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderForfeitedByVendor({ forfeitedAt: '2026-11-21T12:30:00.000Z' }) }),
    ]);
  });

  it.each([
    ['not collected', orderNotCollected()],
    ['forfeited', orderForfeitedByVendor()],
    ['refunded in full', orderRefundedInFull()],
    ['disputed', orderDisputed()],
  ])('records nothing for an order already %s', async (_, ending) => {
    await given(orderPlaced(), orderAccepted(), paymentTaken(), ending);
    tradingDays.end();

    await endAt('2026-11-21T13:05:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it('ends a vendor’s day when another vendor’s day, listed ahead of it, fails to end', async () => {
    const { marketId, date } = orderPlaced().payload;
    const vendorWithAnUnreadableBook = 'vendor-with-an-unreadable-book';
    const anAnswerToNoOrder = orderAccepted({ orderId: 'order-never-placed' });
    store.seedWith(['ordering-order-book', vendorWithAnUnreadableBook, marketId, date].join('/'), [anAnswerToNoOrder], { vendorId: vendorWithAnUnreadableBook });
    await uncollected.add({ vendorId: vendorWithAnUnreadableBook, marketId, date, orderId: 'order-never-placed' });
    await given(orderPlaced(), orderAccepted(), paymentTaken());
    tradingDays.end();

    await endAt('2026-11-21T13:05:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderNotCollected({ notCollectedAt: '2026-11-21T13:05:00.000Z' }) }),
    ]);
  });

  it('answers the vendor’s day that failed to end, with its failure, and not the one that ended', async () => {
    const { marketId, date } = orderPlaced().payload;
    const vendorWithAnUnreadableBook = 'vendor-with-an-unreadable-book';
    const anAnswerToNoOrder = orderAccepted({ orderId: 'order-never-placed' });
    store.seedWith(['ordering-order-book', vendorWithAnUnreadableBook, marketId, date].join('/'), [anAnswerToNoOrder], { vendorId: vendorWithAnUnreadableBook });
    await uncollected.add({ vendorId: vendorWithAnUnreadableBook, marketId, date, orderId: 'order-never-placed' });
    await given(orderPlaced(), orderAccepted(), paymentTaken());
    tradingDays.end();

    const notEnded = await endAt('2026-11-21T13:05:00.000Z');

    expect(notEnded).toEqual([
      { day: VendorMarketDay.from({ vendorId: vendorWithAnUnreadableBook, marketId, date }), failure: expect.any(UnknownOrderError) },
    ]);
  });

  it('ends a vendor’s day when the list gives, ahead of it, a day no order book can be found for', async () => {
    const dayWithoutAMarket = { vendorId: 'another-vendor', marketId: '', date: '2026-11-21' };
    await uncollected.add({ ...dayWithoutAMarket, orderId: 'another-order' });
    await given(orderPlaced(), orderAccepted(), paymentTaken());
    tradingDays.end();

    const notEnded = await endAt('2026-11-21T13:05:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderNotCollected({ notCollectedAt: '2026-11-21T13:05:00.000Z' }) }),
    ]);
    expect(notEnded).toEqual([{ day: dayWithoutAMarket, failure: expect.any(EmptyValueError) }]);
  });
});
