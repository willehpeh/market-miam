import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { LocalDate } from '@market-miam/common';
import { CustomerDetailsErased } from '../customer-details-erasures';
import {
  OrderAccepted,
  OrderCancelled,
  OrderCapturedByHand,
  OrderCollected,
  OrderCollectedWithoutCode,
  OrderDisputed,
  OrderExpired,
  OrderForfeitedByVendor,
  OrderNotCollected,
  OrderPlaced,
  OrderRefundedInFull,
  OrderRefused,
  OrderRefusedByClosing,
  OrderReleased,
  OrderWithdrawn,
  PaymentTaken,
  VendorMarketDay,
} from '../order';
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
    | OrderRefused
    | OrderCancelled
    | OrderExpired
    | OrderWithdrawn
    | OrderReleased
    | OrderCapturedByHand
    | OrderRefusedByClosing
    | OrderForfeitedByVendor
    | OrderRefundedInFull
    | OrderDisputed
    | CustomerDetailsErased
  >({
    OrderPlaced: ({ payload }) =>
      this.store.add(VendorMarketDay.from(payload), new ListedOrder(payload)),
    OrderAccepted: ({ payload }) => this.store.changeState(payload.orderId, 'accepted'),
    PaymentTaken: ({ payload }) => this.store.changeState(payload.orderId, 'paid'),
    OrderNotCollected: ({ payload }) => this.store.changeState(payload.orderId, 'not-collected'),
    OrderCollected: ({ payload }) => this.store.changeState(payload.orderId, 'collected'),
    OrderCollectedWithoutCode: ({ payload }) => this.store.changeState(payload.orderId, 'collected-without-code'),
    OrderRefused: ({ payload }) => this.store.changeState(payload.orderId, 'refused'),
    OrderCancelled: ({ payload }) => this.store.changeState(payload.orderId, 'cancelled'),
    OrderExpired: ({ payload }) => this.store.changeState(payload.orderId, 'expired'),
    OrderWithdrawn: ({ payload }) => this.store.changeState(payload.orderId, 'withdrawn'),
    OrderReleased: ({ payload }) => this.store.changeState(payload.orderId, 'released'),
    OrderCapturedByHand: ({ payload }) => this.store.changeState(payload.orderId, 'captured-by-hand'),
    OrderRefusedByClosing: ({ payload }) => this.store.changeState(payload.orderId, 'refused-by-closing'),
    OrderForfeitedByVendor: ({ payload }) => this.store.changeState(payload.orderId, 'forfeited'),
    OrderRefundedInFull: ({ payload }) => this.store.changeState(payload.orderId, 'refunded'),
    OrderDisputed: ({ payload }) => this.store.changeState(payload.orderId, 'disputed'),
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
