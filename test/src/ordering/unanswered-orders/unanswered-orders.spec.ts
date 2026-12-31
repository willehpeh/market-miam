import { Instant } from '@market-miam/common';
import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, ProjectionSubscription } from '@market-miam/event-sourcing';
import { InMemoryUnansweredOrders, UnansweredOrdersProjection } from '@market-miam/ordering';
import { dayClosedByHand, orderAccepted, orderBookStream, orderCancelled, orderCapturedByHand, orderExpired, orderPlaced, orderRefusedByClosing, orderRefusedForSoldOutDish, orderReleased, orderWithdrawn } from '../order-events';

describe('Unanswered orders', () => {
  let store: InMemoryEventStore;
  let orders: InMemoryUnansweredOrders;
  let subscription: ProjectionSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    orders = new InMemoryUnansweredOrders();
    subscription = new ProjectionSubscription(store, new UnansweredOrdersProjection(orders), new InMemoryCheckpoint('unanswered-orders'));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const AFTER_EVERY_ANSWER = new Instant('2026-11-22T00:00:00.000Z');

  it('lists an order once placed', async () => {
    given(orderPlaced({ answerBy: '2026-11-21T11:52:00.000Z' }));

    await subscription.poll();

    expect(await orders.pastAnswerBy(AFTER_EVERY_ANSWER)).toEqual([
      { vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21', orderId: 'order-id', answerBy: '2026-11-21T11:52:00.000Z' },
    ]);
  });

  it.each([
    ['accepted', orderAccepted()],
    ['refused', orderRefusedForSoldOutDish()],
    ['cancelled', orderCancelled()],
    ['expired', orderExpired()],
    ['withdrawn', orderWithdrawn()],
  ])('drops an order once %s', async (_, answer) => {
    given(orderPlaced(), answer);

    await subscription.poll();

    expect(await orders.pastAnswerBy(AFTER_EVERY_ANSWER)).toEqual([]);
  });

  it('drops an order once its hold is released', async () => {
    given(orderPlaced(), orderReleased());

    await subscription.poll();

    expect(await orders.pastAnswerBy(AFTER_EVERY_ANSWER)).toEqual([]);
  });

  it('drops an order once its payment is captured by hand', async () => {
    given(orderPlaced(), orderCapturedByHand());

    await subscription.poll();

    expect(await orders.pastAnswerBy(AFTER_EVERY_ANSWER)).toEqual([]);
  });

  it('drops an order once refused by closing the day', async () => {
    given(orderPlaced(), dayClosedByHand(), orderRefusedByClosing());

    await subscription.poll();

    expect(await orders.pastAnswerBy(AFTER_EVERY_ANSWER)).toEqual([]);
  });

  it('drops an order once refused for a sold-out dish', async () => {
    given(orderPlaced(), orderRefusedForSoldOutDish());

    await subscription.poll();

    expect(await orders.pastAnswerBy(AFTER_EVERY_ANSWER)).toEqual([]);
  });
});
