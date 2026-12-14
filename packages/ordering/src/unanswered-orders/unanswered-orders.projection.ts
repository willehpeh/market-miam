import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { HoldReleased, OrderAccepted, OrderCancelled, OrderExpired, OrderPlaced, OrderRefused, OrderRefusedByClosing, OrderWithdrawn, PaymentCapturedByHand } from '../order';
import { UnansweredOrdersStore } from './unanswered-orders.store';

@CheckpointedProjection('unanswered-orders')
export class UnansweredOrdersProjection implements Projection {
  private readonly handlers = new EventHandlers<
    | OrderPlaced
    | OrderAccepted
    | OrderRefused
    | OrderRefusedByClosing
    | OrderCancelled
    | OrderExpired
    | OrderWithdrawn
    | HoldReleased
    | PaymentCapturedByHand
  >({
    OrderPlaced: ({ payload: { vendorId, marketId, date, orderId, answerBy } }) =>
      this.store.add({ vendorId, marketId, date, orderId, answerBy }),
    OrderAccepted: ({ payload }) => this.store.remove(payload.orderId),
    OrderRefused: ({ payload }) => this.store.remove(payload.orderId),
    OrderRefusedByClosing: ({ payload }) => this.store.remove(payload.orderId),
    OrderCancelled: ({ payload }) => this.store.remove(payload.orderId),
    OrderExpired: ({ payload }) => this.store.remove(payload.orderId),
    OrderWithdrawn: ({ payload }) => this.store.remove(payload.orderId),
    HoldReleased: ({ payload }) => this.store.remove(payload.orderId),
    PaymentCapturedByHand: ({ payload }) => this.store.remove(payload.orderId),
  });

  constructor(private readonly store: UnansweredOrdersStore) {}

  eventTypes(): string[] {
    return this.handlers.eventTypes();
  }

  handle(event: StoredEvent): Promise<void> {
    return this.handlers.handle(event);
  }

  reset(): Promise<void> {
    return this.store.clear();
  }
}
