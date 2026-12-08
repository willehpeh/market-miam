import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { LocalDate } from '@market-miam/common';
import { CustomerDetailsErased } from '../erase-customer-details/customer-details-erased';
import { OrderPlaced, VendorMarketDay } from '../order';
import { ListedOrder } from './listed-order';
import { OrderListViewStore } from './order-list-view.store';

@CheckpointedProjection('order-list')
export class OrderListProjection implements Projection {
  private readonly handlers = new EventHandlers<OrderPlaced | CustomerDetailsErased>({
    OrderPlaced: ({ payload }) =>
      this.store.add(VendorMarketDay.from(payload), new ListedOrder(payload)),
    CustomerDetailsErased: ({ payload }) => this.store.eraseCustomerNamesThrough(new LocalDate(payload.through)),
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
