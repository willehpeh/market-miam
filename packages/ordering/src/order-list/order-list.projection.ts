import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { Instant, LocalDate } from '@market-miam/common';
import { vendorIdFrom } from '@market-miam/shared-kernel';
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
  OrderLeftUnpaid,
  OrderNotCollected,
  OrderPlaced,
  OrderRefundedInFull,
  OrderRefusedByClosing,
  OrderRefusedForSoldOutDish,
  OrderReleased,
  OrderState,
  OrderWithdrawn,
  PaymentTaken,
  marketDayFrom,
} from '../order';
import { ListedOrder, ListedOrderTimes } from './listed-order';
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
    | OrderCancelled
    | OrderExpired
    | OrderWithdrawn
    | OrderReleased
    | OrderLeftUnpaid
    | OrderCapturedByHand
    | OrderRefusedByClosing
    | OrderRefusedForSoldOutDish
    | OrderForfeitedByVendor
    | OrderRefundedInFull
    | OrderDisputed
    | CustomerDetailsErased
  >({
    OrderPlaced: (event) =>
      this.store.add(marketDayFrom(event.payload, vendorIdFrom(event)), new ListedOrder(event.payload)),
    OrderAccepted: this.movesAt('accepted', 'acceptedAt'),
    PaymentTaken: this.movesTo('paid'),
    OrderNotCollected: this.movesTo('not-collected'),
    OrderCollected: this.movesAt('collected', 'collectedAt'),
    OrderCollectedWithoutCode: this.movesAt('collected-without-code', 'collectedAt'),
    OrderCancelled: this.movesAt('cancelled', 'cancelledAt'),
    OrderExpired: this.movesTo('expired'),
    OrderWithdrawn: this.movesTo('withdrawn'),
    OrderReleased: this.movesTo('released'),
    OrderLeftUnpaid: this.movesTo('unpaid'),
    OrderCapturedByHand: this.movesTo('captured-by-hand'),
    OrderRefusedByClosing: this.movesTo('refused-by-closing'),
    OrderRefusedForSoldOutDish: this.movesTo('refused'),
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

  private movesAt<Time extends keyof ListedOrderTimes>(state: OrderState, time: Time) {
    return ({ payload }: { payload: { orderId: string } & Record<Time, string> }) =>
      this.store.changeState(new OrderId(payload.orderId), state, { [time]: new Instant(payload[time]).inParis().time().value() });
  }
}
