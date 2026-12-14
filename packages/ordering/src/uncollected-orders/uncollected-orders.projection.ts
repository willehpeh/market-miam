import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { OrderCollected, OrderCollectedWithoutCode, OrderForfeitedByVendor, OrderNotCollected, OrderRefundedInFull, PaymentDisputed, PaymentTaken } from '../order';
import { UncollectedOrdersStore } from './uncollected-orders.store';

@CheckpointedProjection('uncollected-orders')
export class UncollectedOrdersProjection implements Projection {
  private readonly handlers = new EventHandlers<
    | PaymentTaken
    | OrderCollected
    | OrderCollectedWithoutCode
    | OrderNotCollected
    | OrderForfeitedByVendor
    | PaymentDisputed
    | OrderRefundedInFull
  >({
    PaymentTaken: ({ payload: { vendorId, marketId, date, orderId } }) => this.store.add({ vendorId, marketId, date, orderId }),
    OrderCollected: ({ payload }) => this.store.remove(payload.orderId),
    OrderCollectedWithoutCode: ({ payload }) => this.store.remove(payload.orderId),
    OrderNotCollected: ({ payload }) => this.store.remove(payload.orderId),
    OrderForfeitedByVendor: ({ payload }) => this.store.remove(payload.orderId),
    PaymentDisputed: ({ payload }) => this.store.remove(payload.orderId),
    OrderRefundedInFull: ({ payload }) => this.store.remove(payload.orderId),
  });

  constructor(private readonly store: UncollectedOrdersStore) {}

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
