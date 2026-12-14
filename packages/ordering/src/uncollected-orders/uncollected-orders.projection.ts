import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { PaymentTaken } from '../order';
import { UncollectedOrdersStore } from './uncollected-orders.store';

@CheckpointedProjection('uncollected-orders')
export class UncollectedOrdersProjection implements Projection {
  private readonly handlers = new EventHandlers<PaymentTaken>({
    PaymentTaken: ({ payload: { vendorId, marketId, date, orderId } }) => this.store.add({ vendorId, marketId, date, orderId }),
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
