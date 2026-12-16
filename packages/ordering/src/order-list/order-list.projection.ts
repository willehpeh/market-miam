import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { LocalDate } from '@market-miam/common';
import { CustomerDetailsErased } from '../customer-details-erasures';
import { OrderAccepted, OrderCollected, OrderCollectedWithoutCode, OrderNotCollected, OrderPlaced, PaymentTaken, VendorMarketDay } from '../order';
import { ListedOrder } from './listed-order';
import { OrderListViewStore } from './order-list-view.store';

@CheckpointedProjection('order-list')
export class OrderListProjection implements Projection {
  private readonly handlers = new EventHandlers<
    | OrderPlaced
    | OrderAccepted
    | PaymentTaken
    | OrderNotCollected
    | OrderCollected
    | OrderCollectedWithoutCode
    | CustomerDetailsErased
  >({
    OrderPlaced: ({ payload }) =>
      this.store.add(VendorMarketDay.from(payload), new ListedOrder(payload)),
    OrderAccepted: ({ payload }) => this.store.changeState(payload.orderId, 'accepted'),
    PaymentTaken: ({ payload }) => this.store.changeState(payload.orderId, 'paid'),
    OrderNotCollected: ({ payload }) => this.store.changeState(payload.orderId, 'not-collected'),
    OrderCollected: ({ payload }) => this.store.changeState(payload.orderId, 'collected'),
    OrderCollectedWithoutCode: ({ payload }) => this.store.changeState(payload.orderId, 'collected-without-code'),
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
