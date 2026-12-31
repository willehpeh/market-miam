import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { OrderAccepted, OrderCancelled, OrderCapturedByHand, OrderExpired, OrderPlaced, OrderRefusedByClosing, OrderRefusedForSoldOutDish, OrderReleased, OrderWithdrawn, OrderId } from '../order';
import { UnansweredOrdersStore } from './unanswered-orders.store';

@CheckpointedProjection('unanswered-orders')
export class UnansweredOrdersProjection implements Projection {
  private readonly handlers = new EventHandlers<
    | OrderPlaced
    | OrderAccepted
    | OrderRefusedByClosing
    | OrderRefusedForSoldOutDish
    | OrderCancelled
    | OrderExpired
    | OrderWithdrawn
    | OrderReleased
    | OrderCapturedByHand
  >({
    OrderPlaced: (event) => {
      const { marketId, date, orderId, answerBy } = event.payload;
      return this.store.add({ vendorId: vendorIdFrom(event), marketId, date, orderId, answerBy });
    },
    OrderAccepted: ({ payload }) => this.store.remove(new OrderId(payload.orderId)),
    OrderRefusedByClosing: ({ payload }) => this.store.remove(new OrderId(payload.orderId)),
    OrderRefusedForSoldOutDish: ({ payload }) => this.store.remove(new OrderId(payload.orderId)),
    OrderCancelled: ({ payload }) => this.store.remove(new OrderId(payload.orderId)),
    OrderExpired: ({ payload }) => this.store.remove(new OrderId(payload.orderId)),
    OrderWithdrawn: ({ payload }) => this.store.remove(new OrderId(payload.orderId)),
    OrderReleased: ({ payload }) => this.store.remove(new OrderId(payload.orderId)),
    OrderCapturedByHand: ({ payload }) => this.store.remove(new OrderId(payload.orderId)),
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
