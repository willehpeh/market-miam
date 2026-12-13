import { Instant } from '@market-miam/common';
import {
  CheckpointedProjection,
  DomainEvent,
  InMemoryCheckpoint,
  InMemoryEventStore,
  PollingSubscription,
  Projection,
} from '@market-miam/event-sourcing';
import { InMemoryUnansweredOrders } from '@market-miam/ordering';
import { orderBookStream, orderPlaced } from '../order-events';

@CheckpointedProjection('unanswered-orders')
class UnansweredOrdersProjection implements Projection {
  constructor(private readonly orders: InMemoryUnansweredOrders) {}

  eventTypes(): string[] {
    return ['OrderPlaced'];
  }

  handle(): Promise<void> {
    return Promise.resolve();
  }

  reset(): Promise<void> {
    return Promise.resolve();
  }
}

describe('Unanswered orders', () => {
  let store: InMemoryEventStore;
  let orders: InMemoryUnansweredOrders;
  let subscription: PollingSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    orders = new InMemoryUnansweredOrders();
    subscription = new PollingSubscription(store, new UnansweredOrdersProjection(orders), new InMemoryCheckpoint('unanswered-orders'));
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
});
