import { EmptyValueError } from '@market-miam/common';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { ExpireUnansweredOrdersHandler, InMemoryUnansweredOrders, OrderBooks, OrderPlaced, UnknownOrderError } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { dayClosedByHand, orderAccepted, orderBookStream, orderCancelled, orderExpired, orderPlaced, orderRefusedByClosing, orderRefusedForSoldOutDish } from '../order-events';

describe('Expire Unanswered Orders', () => {
  const vendorId = 'vendor-id';
  let store: InMemoryEventStore;
  let unanswered: InMemoryUnansweredOrders;

  beforeEach(() => {
    store = new InMemoryEventStore();
    unanswered = new InMemoryUnansweredOrders();
  });

  const given = async (placed: OrderPlaced, ...history: DomainEvent[]): Promise<void> => {
    store.seedWith(orderBookStream(), [placed, ...history], { vendorId });
    const { marketId, date, orderId, answerBy } = placed.payload;
    await unanswered.add({ vendorId, marketId, date, orderId, answerBy });
  };

  const expireAt = (now: string) =>
    new ExpireUnansweredOrdersHandler(unanswered, new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute();

  it('expires an order awaiting an answer past its answerBy', async () => {
    await given(orderPlaced({ answerBy: '2026-11-21T11:52:00.000Z' }));

    await expireAt('2026-11-21T11:53:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderExpired({ expiredAt: '2026-11-21T11:53:00.000Z' }) }),
    ]);
  });

  it('leaves an order whose answerBy hasn’t passed, whatever the view says', async () => {
    store.seedWith(orderBookStream(), [orderPlaced({ answerBy: '2026-11-21T11:52:00.000Z' })], { vendorId });
    const { marketId, date, orderId } = orderPlaced().payload;
    await unanswered.add({ vendorId, marketId, date, orderId, answerBy: '2026-11-21T11:40:00.000Z' });

    await expireAt('2026-11-21T11:45:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    ['accepted', orderAccepted()],
    ['refused', orderRefusedForSoldOutDish()],
    ['cancelled', orderCancelled()],
    ['expired', orderExpired()],
  ])('records nothing for an order %s since the view listed it', async (_, answer) => {
    await given(orderPlaced({ answerBy: '2026-11-21T11:52:00.000Z' }), answer);

    await expireAt('2026-11-21T11:53:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing for an order refused by closing the day since the view listed it', async () => {
    await given(orderPlaced({ answerBy: '2026-11-21T11:52:00.000Z' }), dayClosedByHand(), orderRefusedByClosing());

    await expireAt('2026-11-21T11:53:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it('expires a customer’s order when another customer’s order, listed ahead of it, fails to expire', async () => {
    const { marketId, date } = orderPlaced().payload;
    await unanswered.add({ vendorId, marketId, date, orderId: 'order-its-book-never-recorded', answerBy: '2026-11-21T11:50:00.000Z' });
    await given(orderPlaced({ answerBy: '2026-11-21T11:52:00.000Z' }));

    await expireAt('2026-11-21T11:53:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderExpired({ expiredAt: '2026-11-21T11:53:00.000Z' }) }),
    ]);
  });

  it('answers the order that failed to expire, as the list gave it, with its failure, and not the one that expired', async () => {
    const { marketId, date } = orderPlaced().payload;
    await unanswered.add({ vendorId, marketId, date, orderId: 'order-its-book-never-recorded', answerBy: '2026-11-21T11:50:00.000Z' });
    await given(orderPlaced({ answerBy: '2026-11-21T11:52:00.000Z' }));

    const notExpired = await expireAt('2026-11-21T11:53:00.000Z');

    expect(notExpired).toEqual([
      {
        order: { vendorId, marketId, date, orderId: 'order-its-book-never-recorded', answerBy: '2026-11-21T11:50:00.000Z' },
        failure: expect.any(UnknownOrderError),
      },
    ]);
  });

  it('expires a customer’s order when the list gives, ahead of it, a row no order book can be found for', async () => {
    const rowWithoutAMarket = { vendorId, marketId: '', date: '2026-11-21', orderId: 'another-order', answerBy: '2026-11-21T11:50:00.000Z' };
    await unanswered.add(rowWithoutAMarket);
    await given(orderPlaced({ answerBy: '2026-11-21T11:52:00.000Z' }));

    const notExpired = await expireAt('2026-11-21T11:53:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderExpired({ expiredAt: '2026-11-21T11:53:00.000Z' }) }),
    ]);
    expect(notExpired).toEqual([{ order: rowWithoutAMarket, failure: expect.any(EmptyValueError) }]);
  });
});
