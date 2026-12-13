import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { OrderPlaced } from '../order';
import { UnansweredOrdersStore } from './unanswered-orders.store';

@CheckpointedProjection('unanswered-orders')
export class UnansweredOrdersProjection implements Projection {
  private readonly handlers = new EventHandlers<OrderPlaced>({
    OrderPlaced: ({ payload: { vendorId, marketId, date, orderId, answerBy } }) =>
      this.store.add({ vendorId, marketId, date, orderId, answerBy }),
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
