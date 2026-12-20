import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { OrderCollected, OrderCollectedWithoutCode, OrderDisputed, OrderForfeitedByVendor, OrderNotCollected, OrderRefundedInFull, PaymentTaken } from '../order';
import { UncollectedOrdersStore } from './uncollected-orders.store';

@CheckpointedProjection('uncollected-orders')
export class UncollectedOrdersProjection implements Projection {
  private readonly handlers = new EventHandlers<
    | PaymentTaken
    | OrderCollected
    | OrderCollectedWithoutCode
    | OrderNotCollected
    | OrderForfeitedByVendor
    | OrderDisputed
    | OrderRefundedInFull
  >({
    PaymentTaken: (event) => {
      const { marketId, date, orderId } = event.payload;
      return this.store.add({ vendorId: vendorIdFrom(event), marketId, date, orderId });
    },
    OrderCollected: ({ payload }) => this.store.remove(payload.orderId),
    OrderCollectedWithoutCode: ({ payload }) => this.store.remove(payload.orderId),
    OrderNotCollected: ({ payload }) => this.store.remove(payload.orderId),
    OrderForfeitedByVendor: ({ payload }) => this.store.remove(payload.orderId),
    OrderDisputed: ({ payload }) => this.store.remove(payload.orderId),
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
