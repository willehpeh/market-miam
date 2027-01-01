import { Aggregate } from '@market-miam/event-sourcing';
import { Instant, Option } from '@market-miam/common';
import { DayClosedByHand, DayReopened, OrderEvent, OrderPlaced, OrderNotPlaced, UnmatchedCodeEntered, WrongCodeAlarmTripped } from './events';
import { RefusalReason } from './refusal-reason';
import { TradingDay } from './trading-day';
import { EndingDay } from './ending-day';
import { HeldOrder } from './held-order';
import { OrderId } from './order-id';
import { CollectionCode } from './collection-code';
import { CollectionCodes } from './collection-codes';
import { UnknownOrderError } from './unknown-order.error';
import { VendorMarketDay } from './vendor-market-day';
import { Receipt } from './receipt';
import { CodeEntry } from './code-entry';
import { OrderAtTheStall } from './order-at-the-stall';
import { RefundId } from './refund-id';
import { DisputeId } from './dispute-id';
import { PaymentLedger } from './payment-ledger';
import { Amount } from './amount';
import { OrderForCustomer } from './order-for-customer';
import { PlacedOrder } from './placed-order';
import { OrderBookChildEntity } from './order-book-child-entity';
import { CheckedOutOrder } from './checked-out-order';
import { UnplacedOrder } from './unplaced-order';
import { SoldOut } from './sold-out';
import { OrderLine } from './order-line';

export class OrderBook extends Aggregate {
  private static readonly WRONG_CODES_TRIPPING_THE_ALARM = 8;

  private readonly _payments: PaymentLedger;
  private readonly _placedOrders = new Map<string, PlacedOrder>();
  private readonly _checkedOutOrders = new Map<string, CheckedOutOrder>();
  private readonly _paidOrdersByCode = new Map<string, PlacedOrder>();
  private _closedByHand = false;
  private _wrongCodes = 0;

  constructor(private readonly _day: VendorMarketDay) {
    super();
    this._payments = new PaymentLedger(_day);
  }

  place(held: HeldOrder, day: TradingDay, placedAt: Instant) {
    if (this._payments.hasHoldFor(held.orderId)) {
      return;
    }
    const availability = day.availabilityOf(held.lines.map((line) => line.basketLine()));
    this.raise(availability === 'available'
      ? this.orderPlaced(held, placedAt, day.answerBy(placedAt))
      : this.orderNotPlaced(held, availability, placedAt));
  }

  accept(orderId: OrderId, acceptedAt: Instant) {
    this.placedOrder(orderId).accept(acceptedAt);
    this.raiseFromPlacedOrders();
  }

  cancel(orderId: OrderId, cancelledAt: Instant) {
    this.placedOrder(orderId).cancel(cancelledAt);
    this.raiseFromPlacedOrders();
  }

  expire(orderId: OrderId, expiredAt: Instant) {
    this.placedOrder(orderId).expire(expiredAt);
    this.raiseFromPlacedOrders();
  }

  withdraw(orderId: OrderId, withdrawnAt: Instant) {
    this.placedOrder(orderId).withdraw(withdrawnAt);
    this.raiseFromPlacedOrders();
  }

  closeByHand(closedAt: Instant) {
    if (this._placedOrders.size === 0 || this._closedByHand) {
      return;
    }
    this.raise(this.dayClosedByHand(closedAt));
    this.placedOrders().forEach((order) => order.refuseByClosing(closedAt));
    this.raiseFromPlacedOrders();
  }

  refuseForSoldOutDish(soldOut: SoldOut, soldOutAt: Instant) {
    this.placedOrders().forEach((order) => order.refuseForSoldOutDish(soldOut, soldOutAt));
    this.raiseFromPlacedOrders();
  }

  reopen(reopenedAt: Instant) {
    if (!this._closedByHand) {
      return;
    }
    this.raise(this.dayReopened(reopenedAt));
  }

  end(day: EndingDay, endedAt: Instant) {
    if (!day.hasEnded()) {
      return;
    }
    if (this._closedByHand || day.forfeitsUncollected()) {
      this.placedOrders().forEach((order) => order.forfeit(endedAt));
    } else {
      this.placedOrders().forEach((order) => order.leaveUncollected(endedAt));
    }
    this.raiseFromPlacedOrders();
  }

  recordPayment(orderId: OrderId, codes: CollectionCodes, amount: Amount, takenAt: Instant) {
    if (this._payments.hasCaptured(orderId)) {
      return;
    }
    if (!this.checkedOutOrder(orderId).awaitsPayment()) {
      this.recordCaptureByHand(orderId, amount, takenAt);
      return;
    }
    this.placedOrder(orderId).pay(this.unusedCodeFrom(codes), amount, takenAt);
    this.raiseFromPlacedOrders();
  }

  recordRefund(orderId: OrderId, refundId: RefundId, amount: Amount, refundedAt: Instant) {
    this._payments.recordRefund(orderId, refundId, amount, refundedAt);
    this.raiseFrom(this._payments);
    if (this._payments.isRefundedInFull(orderId)) {
      this.checkedOutOrder(orderId).refundInFull(refundedAt);
    }
    this.raiseFromPlacedOrders();
  }

  recordRefundFailure(orderId: OrderId, refundId: RefundId, amount: Amount, failedAt: Instant) {
    this._payments.recordRefundFailure(orderId, refundId, amount, failedAt);
    this.raiseFrom(this._payments);
  }

  recordDispute(orderId: OrderId, disputeId: DisputeId, amount: Amount, disputedAt: Instant) {
    this._payments.recordDispute(orderId, disputeId, amount, disputedAt);
    this.raiseFrom(this._payments);
    this.checkedOutOrder(orderId).dispute(disputedAt);
    this.raiseFromPlacedOrders();
  }

  recordDisputeWon(orderId: OrderId, disputeId: DisputeId, wonAt: Instant) {
    this._payments.recordDisputeWon(orderId, disputeId, wonAt);
    this.raiseFrom(this._payments);
  }

  recordDisputeLost(orderId: OrderId, disputeId: DisputeId, lostAt: Instant) {
    this._payments.recordDisputeLost(orderId, disputeId, lostAt);
    this.raiseFrom(this._payments);
  }

  enterCode(code: CollectionCode, enteredAt: Instant): CodeEntry {
    const order = this._paidOrdersByCode.get(code.value());
    if (!order) {
      this.raise(this.unmatchedCodeEntered(enteredAt));
      if (this._wrongCodes === OrderBook.WRONG_CODES_TRIPPING_THE_ALARM) {
        this.raise(this.wrongCodeAlarmTripped(enteredAt));
      }
      return { outcome: 'unmatched' };
    }
    const reason = order.reasonNotCollectable();
    if (reason) {
      return { outcome: reason, order: order.atTheStall };
    }
    order.collect(enteredAt);
    this.raiseFromPlacedOrders();
    return { outcome: 'collected', order: order.atTheStall };
  }

  handOverWithoutCode(orderId: OrderId, collectedAt: Instant) {
    this.placedOrder(orderId).handOverWithoutCode(collectedAt);
    this.raiseFromPlacedOrders();
  }

  recordHoldRelease(orderId: OrderId, releasedAt: Instant) {
    if (!this._payments.hasHoldFor(orderId)) {
      return;
    }
    this._payments.recordHoldRelease(orderId, releasedAt);
    this.raiseFrom(this._payments);
    this.checkedOutOrder(orderId).release(releasedAt);
    this.raiseFromPlacedOrders();
  }

  recordCaptureRefusal(orderId: OrderId, refusedAt: Instant) {
    const order = this.placedOrder(orderId);
    if (!order.awaitsPayment()) {
      return;
    }
    this._payments.recordCaptureRefusal(orderId, refusedAt);
    this.raiseFrom(this._payments);
    order.leaveUnpaid(refusedAt);
    this.raiseFromPlacedOrders();
  }

  customerEmailOf(orderId: OrderId): string | undefined {
    return this._placedOrders.get(orderId.value())?.customerEmail;
  }

  isEndingRefund(orderId: OrderId, refundId: RefundId): boolean {
    return this.placedOrder(orderId).isEndedWith(refundId);
  }

  receiptFor(orderId: OrderId): Receipt {
    return this.placedOrder(orderId).receipt();
  }

  orderForCustomer(orderId: OrderId, at: Instant): Option<OrderForCustomer> {
    return Option.of(this._checkedOutOrders.get(orderId.value())?.forCustomerAt(at));
  }

  streamId(): string {
    return `ordering-order-book/${this._day.id()}`;
  }

  apply(event: OrderEvent): void {
    switch (event.type) {
      case 'OrderPlaced': {
        const { orderId, paymentId, accountId, answerBy } = event.payload;
        const hold = { paymentId, accountId };
        this._payments.hold(new OrderId(orderId), hold);
        const order = new PlacedOrder(this._day, new OrderId(orderId), hold, new Instant(answerBy), new Receipt(event.payload), event.payload.lines.map((line) => OrderLine.from(line)), new OrderAtTheStall(event.payload), event.payload.customerEmail);
        this._placedOrders.set(orderId, order);
        this._checkedOutOrders.set(orderId, order);
        break;
      }
      case 'OrderNotPlaced':
        this._payments.hold(new OrderId(event.payload.orderId), { paymentId: event.payload.paymentId, accountId: event.payload.accountId });
        this._checkedOutOrders.set(event.payload.orderId, new UnplacedOrder(event.payload.reason));
        break;
      case 'OrderAccepted':
      case 'OrderCancelled':
      case 'OrderExpired':
      case 'OrderWithdrawn':
      case 'OrderCapturedByHand':
      case 'OrderReleased':
      case 'OrderRefusedByClosing':
      case 'OrderRefusedForSoldOutDish':
      case 'OrderCollected':
      case 'OrderCollectedWithoutCode':
      case 'OrderNotCollected':
      case 'OrderForfeitedByVendor':
      case 'OrderRefundedInFull':
      case 'OrderDisputed':
      case 'OrderLeftUnpaid':
        this.placedOrderOf(event.payload).apply(event);
        break;
      case 'PaymentTaken': {
        const order = this.placedOrderOf(event.payload);
        order.apply(event);
        this._paidOrdersByCode.set(event.payload.code, order);
        this._payments.capture(new OrderId(event.payload.orderId), new Amount(event.payload.amount));
        break;
      }
      case 'PaymentCapturedByHand':
      case 'HoldReleased':
      case 'RefundFailed':
      case 'PaymentDisputed':
      case 'DisputeWon':
      case 'DisputeLost':
      case 'CaptureRefused':
        this._payments.apply(event);
        break;
      case 'PaymentRefunded':
        this._payments.apply(event);
        this.checkedOutOrder(new OrderId(event.payload.orderId)).refund(new RefundId(event.payload.refundId), this._payments.capturedPaymentOf(new OrderId(event.payload.orderId)));
        break;
      case 'DayClosedByHand':
        this._closedByHand = true;
        break;
      case 'DayReopened':
        this._closedByHand = false;
        break;
      case 'UnmatchedCodeEntered':
        this._wrongCodes += 1;
        break;
      case 'WrongCodeAlarmTripped':
        break;
    }
  }

  private recordCaptureByHand(orderId: OrderId, amount: Amount, capturedAt: Instant) {
    this._payments.recordCaptureByHand(orderId, amount, capturedAt);
    this.raiseFrom(this._payments);
    this.checkedOutOrder(orderId).captureByHand(capturedAt);
    this.raiseFromPlacedOrders();
  }

  private raiseFromPlacedOrders() {
    this.placedOrders().forEach((order) => this.raiseFrom(order));
  }

  private raiseFrom(entity: OrderBookChildEntity) {
    entity.raisedEvents().forEach((event) => this.raise(event));
    entity.purgeRaisedEvents();
  }

  private placedOrders(): PlacedOrder[] {
    return [...this._placedOrders.values()];
  }

  private placedOrderOf({ orderId }: { orderId: string }): PlacedOrder {
    return this.placedOrder(new OrderId(orderId));
  }

  private checkedOutOrder(orderId: OrderId): CheckedOutOrder {
    const order = this._checkedOutOrders.get(orderId.value());
    if (!order) {
      throw new UnknownOrderError();
    }
    return order;
  }

  private placedOrder(orderId: OrderId): PlacedOrder {
    const placed = this._placedOrders.get(orderId.value());
    if (!placed) {
      throw new UnknownOrderError();
    }
    return placed;
  }

  private orderPlaced(held: HeldOrder, placedAt: Instant, answerBy: Instant): OrderPlaced {
    return {
      type: 'OrderPlaced',
      payload: {
        ...this._day.marketDay(),
        orderId: held.orderId.value(),
        lines: held.lines.map((line) => line.snapshot()),
        number: this._placedOrders.size + 1,
        paymentId: held.paymentId.value(),
        accountId: held.accountId.value(),
        acceptedTermsOfSale: held.acceptedTermsOfSale.value(),
        customerName: held.customerName.value(),
        customerEmail: held.customerEmail.value(),
        placedAt: placedAt.value(),
        answerBy: answerBy.value(),
      },
      version: 1,
    };
  }

  private unusedCodeFrom(codes: CollectionCodes): CollectionCode {
    const code = codes.next();
    return this._paidOrdersByCode.has(code.value()) ? this.unusedCodeFrom(codes) : code;
  }

  private dayClosedByHand(closedAt: Instant): DayClosedByHand {
    return {
      type: 'DayClosedByHand',
      payload: { ...this._day.marketDay(), closedAt: closedAt.value() },
      version: 1,
    };
  }

  private dayReopened(reopenedAt: Instant): DayReopened {
    return {
      type: 'DayReopened',
      payload: { ...this._day.marketDay(), reopenedAt: reopenedAt.value() },
      version: 1,
    };
  }

  private unmatchedCodeEntered(enteredAt: Instant): UnmatchedCodeEntered {
    return {
      type: 'UnmatchedCodeEntered',
      payload: { ...this._day.marketDay(), enteredAt: enteredAt.value() },
      version: 1,
    };
  }

  private wrongCodeAlarmTripped(trippedAt: Instant): WrongCodeAlarmTripped {
    return {
      type: 'WrongCodeAlarmTripped',
      payload: { ...this._day.marketDay(), trippedAt: trippedAt.value() },
      version: 1,
    };
  }

  private orderNotPlaced(held: HeldOrder, reason: RefusalReason, notPlacedAt: Instant): OrderNotPlaced {
    return {
      type: 'OrderNotPlaced',
      payload: {
        ...this._day.marketDay(),
        orderId: held.orderId.value(),
        lines: held.lines.map((line) => line.snapshot()),
        paymentId: held.paymentId.value(),
        accountId: held.accountId.value(),
        reason,
        customerEmail: this._day.isOverAt(notPlacedAt) ? undefined : held.customerEmail.value(),
        notPlacedAt: notPlacedAt.value(),
      },
      version: 1,
    };
  }
}
