import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { Instant, LocalDate } from '@market-miam/common';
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
  OrderId,
  OrderNotCollected,
  OrderPlaced,
  OrderRefundedInFull,
  OrderRefused,
  OrderRefusedByClosing,
  OrderReleased,
  OrderState,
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
    OrderAccepted: ({ payload }) =>
      this.store.changeState(new OrderId(payload.orderId), 'accepted', { acceptedAt: new Instant(payload.acceptedAt).inParis().time().value() }),
    PaymentTaken: this.movesTo('paid'),
    OrderNotCollected: this.movesTo('not-collected'),
    OrderCollected: ({ payload }) =>
      this.store.changeState(new OrderId(payload.orderId), 'collected', { collectedAt: new Instant(payload.collectedAt).inParis().time().value() }),
    OrderCollectedWithoutCode: ({ payload }) =>
      this.store.changeState(new OrderId(payload.orderId), 'collected-without-code', { collectedAt: new Instant(payload.collectedAt).inParis().time().value() }),
    OrderRefused: this.movesTo('refused'),
    OrderCancelled: ({ payload }) =>
      this.store.changeState(new OrderId(payload.orderId), 'cancelled', { cancelledAt: new Instant(payload.cancelledAt).inParis().time().value() }),
    OrderExpired: this.movesTo('expired'),
    OrderWithdrawn: this.movesTo('withdrawn'),
    OrderReleased: this.movesTo('released'),
    OrderCapturedByHand: this.movesTo('captured-by-hand'),
    OrderRefusedByClosing: this.movesTo('refused-by-closing'),
    OrderForfeitedByVendor: this.movesTo('forfeited'),
    OrderRefundedInFull: this.movesTo('refunded'),
    OrderDisputed: this.movesTo('disputed'),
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

  private movesTo(state: OrderState) {
    return ({ payload }: { payload: { orderId: string } }) => this.store.changeState(new OrderId(payload.orderId), state);
  }
}
