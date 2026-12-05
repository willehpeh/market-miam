import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { OrderPlaced } from '../order';
import { OrderListViewStore } from './order-list-view.store';

@CheckpointedProjection('order-list')
export class OrderListProjection implements Projection {
  private readonly handlers = new EventHandlers<OrderPlaced>({
    OrderPlaced: ({ payload }) =>
      this.store.add(payload.vendorId, payload.marketId, payload.date, {
        number: payload.number,
        lines: payload.lines,
        receivedAt: payload.placedAt,
        status: 'awaiting-answer',
      }),
  });

  constructor(private readonly store: OrderListViewStore) {}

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
