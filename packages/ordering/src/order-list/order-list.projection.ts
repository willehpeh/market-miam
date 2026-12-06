import { Instant, LocalDate } from '@market-miam/common';
import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { MarketId, VendorId } from '@market-miam/shared-kernel';
import { OrderPlaced, VendorMarketDay } from '../order';
import { ListedOrder } from './listed-order';
import { OrderListViewStore } from './order-list-view.store';

@CheckpointedProjection('order-list')
export class OrderListProjection implements Projection {
  private readonly handlers = new EventHandlers<OrderPlaced>({
    OrderPlaced: ({ payload }) =>
      this.store.add(new VendorMarketDay(new VendorId(payload.vendorId), new MarketId(payload.marketId), new LocalDate(payload.date)), this.listed(payload)),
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

  private listed(placed: OrderPlaced['payload']): ListedOrder {
    return {
      number: placed.number,
      lines: placed.lines.map((line) => ({
        name: `${line.name}${line.variant === undefined ? '' : ` · ${line.variant}`}`,
        quantity: line.quantity,
      })),
      total: placed.lines.reduce((total, line) => total + line.quantity * line.unitPrice, 0),
      receivedAt: new Instant(placed.placedAt).inParis().time().value(),
      status: 'awaiting-answer',
    };
  }
}
