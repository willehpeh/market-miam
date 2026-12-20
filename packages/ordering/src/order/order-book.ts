import { Aggregate } from '@market-miam/event-sourcing';
import { Instant } from '@market-miam/common';
import { DayClosedByHand, DayReopened, HoldReleased, OrderAccepted, OrderCancelled, OrderCollected, OrderCollectedWithoutCode, OrderEvent, OrderExpired, OrderForfeitedByVendor, OrderPlaced, OrderNotCollected, OrderNotPlaced, OrderRefused, OrderRefusedByClosing, OrderWithdrawn, PaymentCapturedByHand, PaymentRefunded, PaymentTaken, UnmatchedCodeEntered, RefundFailed, PaymentDisputed, DisputeWon, DisputeLost, OrderRefundedInFull, OrderReleased, OrderCapturedByHand, OrderDisputed } from './events';
import { RefusalReason } from './refusal-reason';
import { TradingDay } from './trading-day';
import { EndingDay } from './ending-day';
import { HeldOrder } from './held-order';
import { OrderId } from './order-id';
import { CollectionCode } from './collection-code';
import { CollectionCodes } from './collection-codes';
import { UnknownOrderError } from './unknown-order.error';
import { OrderNotPaidError } from './order-not-paid.error';
import { VendorMarketDay } from './vendor-market-day';
import { Receipt } from './receipt';
import { CodeEntry } from './code-entry';
import { OrderAtTheStall } from './order-at-the-stall';
import { RefundId } from './refund-id';
import { DisputeId } from './dispute-id';
import { CapturedPayment } from './captured-payment';
import { Amount } from './amount';
import { OrderForCustomer } from './order-for-customer';
import { Hold, PlacedOrder } from './placed-order';

export class OrderBook extends Aggregate {
  private readonly _holds = new Map<string, Hold>();
  private readonly _placedOrders = new Map<string, PlacedOrder>();
  private readonly _ordersNotPlaced = new Map<string, RefusalReason>();
  private readonly _paidOrdersByCode = new Map<string, PlacedOrder>();
  private readonly _capturedPayments = new Map<string, CapturedPayment>();
  private readonly _releasedHolds = new Set<string>();
  private _closedByHand = false;

  constructor(private readonly _day: VendorMarketDay) {
    super();
  }

  place(held: HeldOrder, day: TradingDay, placedAt: Instant) {
    if (this._holds.has(held.orderId.value())) {
      return;
    }
    const availability = day.availabilityOf(held.lines.map((line) => line.basketLine()));
    this.raise(availability === 'available'
      ? this.orderPlaced(held, placedAt, day.answerBy(placedAt))
      : this.orderNotPlaced(held, availability, placedAt));
  }

  accept(orderId: OrderId, acceptedAt: Instant) {
    const order = this.placedOrder(orderId);
    if (order.isAccepted()) {
      return;
    }
    order.refuseAnswerIfClosedAt(acceptedAt);
    this.raise(this.orderAccepted(order, acceptedAt));
  }

  refuse(orderId: OrderId, refusedAt: Instant) {
    const order = this.placedOrder(orderId);
    if (order.isClosed('refused')) {
      return;
    }
    order.refuseIfAccepted();
    order.refuseAnswerIfClosedAt(refusedAt);
    this.raise(this.orderRefused(order, refusedAt));
  }

  cancel(orderId: OrderId, cancelledAt: Instant) {
    const order = this.placedOrder(orderId);
    if (order.isClosed('cancelled')) {
      return;
    }
    order.refuseIfAccepted();
    order.refuseAnswerIfClosedAt(cancelledAt);
    this.raise(this.orderCancelled(order, cancelledAt));
  }

  expire(orderId: OrderId, expiredAt: Instant) {
    const order = this.placedOrder(orderId);
    if (order.isOverdueAt(expiredAt)) {
      this.raise(this.orderExpired(order, expiredAt));
    }
  }

  withdraw(orderId: OrderId, withdrawnAt: Instant) {
    const order = this.placedOrder(orderId);
    if (order.awaitsAnswer()) {
      this.raise(this.orderWithdrawn(order, withdrawnAt));
    }
  }

  closeByHand(closedAt: Instant) {
    if (this._placedOrders.size === 0 || this._closedByHand) {
      return;
    }
    this.raise(this.dayClosedByHand(closedAt));
    this.placedOrders()
      .filter((order) => order.awaitsAnswerAt(closedAt))
      .forEach((order) => this.raise(this.orderRefusedByClosing(order, closedAt)));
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
    const forfeited = this._closedByHand || day.forfeitsUncollected();
    this.placedOrders()
      .filter((order) => order.awaitsCollection())
      .forEach((order) => this.raise(forfeited
        ? this.orderForfeitedByVendor(order, endedAt)
        : this.orderNotCollected(order.id, endedAt)));
  }

  recordPayment(orderId: OrderId, codes: CollectionCodes, amount: Amount, takenAt: Instant) {
    if (this._capturedPayments.has(orderId.value())) {
      return;
    }
    if (!this._placedOrders.get(orderId.value())?.isAccepted()) {
      this.recordCaptureByHand(orderId, amount, takenAt);
      return;
    }
    this.raise(this.paymentTaken(orderId, this.unusedCodeFrom(codes), amount, takenAt));
  }

  recordRefund(orderId: OrderId, refundId: RefundId, amount: Amount, refundedAt: Instant) {
    const hold = this.holdOf(orderId);
    const payment = this.capturedPaymentOf(orderId);
    if (payment.hasRefund(refundId)) {
      return;
    }
    this.raise(this.paymentRefunded(orderId, hold, refundId, amount, refundedAt));
    if (this._placedOrders.get(orderId.value())?.isCollectable() && payment.isRefundedInFull()) {
      this.raise(this.orderRefundedInFull(orderId, hold, refundedAt));
    }
  }

  recordRefundFailure(orderId: OrderId, refundId: RefundId, amount: Amount, failedAt: Instant) {
    const hold = this.holdOf(orderId);
    if (this.capturedPaymentOf(orderId).hasFailedRefund(refundId)) {
      return;
    }
    this.raise(this.refundFailed(orderId, hold, refundId, amount, failedAt));
  }

  recordDispute(orderId: OrderId, disputeId: DisputeId, amount: Amount, disputedAt: Instant) {
    const hold = this.holdOf(orderId);
    if (this.capturedPaymentOf(orderId).hasDispute(disputeId)) {
      return;
    }
    this.raise(this.paymentDisputed(orderId, hold, disputeId, amount, disputedAt));
    if (this._placedOrders.get(orderId.value())?.isCollectable()) {
      this.raise(this.orderDisputed(orderId, hold, disputedAt));
    }
  }

  recordDisputeWon(orderId: OrderId, disputeId: DisputeId, wonAt: Instant) {
    const hold = this.holdOf(orderId);
    if (this.capturedPaymentOf(orderId).hasClosedDispute(disputeId)) {
      return;
    }
    this.raise(this.disputeWon(orderId, hold, disputeId, wonAt));
  }

  recordDisputeLost(orderId: OrderId, disputeId: DisputeId, lostAt: Instant) {
    const hold = this.holdOf(orderId);
    if (this.capturedPaymentOf(orderId).hasClosedDispute(disputeId)) {
      return;
    }
    this.raise(this.disputeLost(orderId, hold, disputeId, lostAt));
  }

  enterCode(code: CollectionCode, enteredAt: Instant): CodeEntry {
    const order = this._paidOrdersByCode.get(code.value());
    if (!order) {
      this.raise(this.unmatchedCodeEntered(enteredAt));
      return { outcome: 'unmatched' };
    }
    const reason = order.reasonNotCollectable();
    if (reason) {
      return { outcome: reason, order: order.atTheStall };
    }
    this.raise(this.orderCollected(order.id, enteredAt));
    return { outcome: 'collected', order: order.atTheStall };
  }

  handOverWithoutCode(orderId: OrderId, collectedAt: Instant) {
    const order = this.placedOrder(orderId);
    if (order.isCollected()) {
      return;
    }
    order.refuseHandOverIfNotCollectable();
    this.raise(this.orderCollectedWithoutCode(orderId, collectedAt));
  }

  recordHoldRelease(orderId: OrderId, releasedAt: Instant) {
    const hold = this._holds.get(orderId.value());
    if (!hold || this._releasedHolds.has(orderId.value())) {
      return;
    }
    this.raise(this.holdReleased(orderId, hold, releasedAt));
    if (this._placedOrders.get(orderId.value())?.isOpen()) {
      this.raise(this.orderReleased(orderId, hold, releasedAt));
    }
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

  orderForCustomer(orderId: OrderId, at: Instant): OrderForCustomer {
    const notPlaced = this._ordersNotPlaced.get(orderId.value());
    if (notPlaced) {
      return { state: 'not-placed', reason: notPlaced };
    }
    return this.placedOrder(orderId).forCustomerAt(at, this._day);
  }

  streamId(): string {
    return `ordering-order-book/${this._day.id()}`;
  }

  apply(event: OrderEvent): void {
    switch (event.type) {
      case 'OrderPlaced': {
        const { orderId, paymentId, accountId, answerBy } = event.payload;
        const hold = { paymentId, accountId };
        this._holds.set(orderId, hold);
        this._placedOrders.set(orderId, new PlacedOrder(new OrderId(orderId), hold, new Instant(answerBy), new Receipt(event.payload), new OrderAtTheStall(event.payload), event.payload.customerEmail));
        break;
      }
      case 'OrderNotPlaced':
        this._holds.set(event.payload.orderId, { paymentId: event.payload.paymentId, accountId: event.payload.accountId });
        this._ordersNotPlaced.set(event.payload.orderId, event.payload.reason);
        break;
      case 'OrderAccepted':
        this.placedOrderOf(event.payload).accept();
        break;
      case 'OrderRefused':
        this.placedOrderOf(event.payload).close('refused');
        break;
      case 'OrderCancelled':
        this.placedOrderOf(event.payload).close('cancelled');
        break;
      case 'OrderExpired':
        this.placedOrderOf(event.payload).close('expired');
        break;
      case 'OrderWithdrawn':
        this.placedOrderOf(event.payload).close('withdrawn');
        break;
      case 'OrderCapturedByHand':
        this.placedOrderOf(event.payload).close('captured-by-hand');
        break;
      case 'OrderReleased':
        this.placedOrderOf(event.payload).close('released');
        break;
      case 'OrderRefusedByClosing':
        this.placedOrderOf(event.payload).close('refused-by-closing');
        break;
      case 'PaymentTaken': {
        const order = this.placedOrderOf(event.payload);
        order.pay(event.payload.code);
        this._paidOrdersByCode.set(event.payload.code, order);
        this._capturedPayments.set(event.payload.orderId, new CapturedPayment(new Amount(event.payload.amount)));
        break;
      }
      case 'PaymentCapturedByHand':
        this._capturedPayments.set(event.payload.orderId, new CapturedPayment(new Amount(event.payload.amount)));
        break;
      case 'HoldReleased':
        this._releasedHolds.add(event.payload.orderId);
        break;
      case 'OrderCollected':
        this.placedOrderOf(event.payload).collect('collected');
        break;
      case 'OrderCollectedWithoutCode':
        this.placedOrderOf(event.payload).collect('collected-without-code');
        break;
      case 'OrderNotCollected':
        this.placedOrderOf(event.payload).leaveUncollected();
        break;
      case 'OrderForfeitedByVendor':
        this.placedOrderOf(event.payload).end('forfeited');
        break;
      case 'OrderRefundedInFull':
        this.placedOrderOf(event.payload).end('refunded');
        break;
      case 'OrderDisputed':
        this.placedOrderOf(event.payload).end('disputed');
        break;
      case 'DayClosedByHand':
        this._closedByHand = true;
        break;
      case 'DayReopened':
        this._closedByHand = false;
        break;
      case 'PaymentRefunded': {
        const refundId = new RefundId(event.payload.refundId);
        const payment = this.capturedPaymentOf(new OrderId(event.payload.orderId));
        payment.refund(refundId, new Amount(event.payload.amount));
        this._placedOrders.get(event.payload.orderId)?.refund(refundId, payment);
        break;
      }
      case 'RefundFailed':
        this.capturedPaymentOf(new OrderId(event.payload.orderId)).failRefund(new RefundId(event.payload.refundId));
        break;
      case 'PaymentDisputed':
        this.capturedPaymentOf(new OrderId(event.payload.orderId)).dispute(new DisputeId(event.payload.disputeId));
        break;
      case 'DisputeWon':
      case 'DisputeLost':
        this.capturedPaymentOf(new OrderId(event.payload.orderId)).closeDispute(new DisputeId(event.payload.disputeId));
        break;
      case 'UnmatchedCodeEntered':
        break;
    }
  }

  private recordCaptureByHand(orderId: OrderId, amount: Amount, capturedAt: Instant) {
    const hold = this.holdOf(orderId);
    this.raise(this.paymentCapturedByHand(orderId, hold, amount, capturedAt));
    if (this._placedOrders.get(orderId.value())?.isOpen()) {
      this.raise(this.orderCapturedByHand(orderId, hold, capturedAt));
    }
  }

  private placedOrders(): PlacedOrder[] {
    return [...this._placedOrders.values()];
  }

  private placedOrderOf({ orderId }: { orderId: string }): PlacedOrder {
    return this.placedOrder(new OrderId(orderId));
  }

  private placedOrder(orderId: OrderId): PlacedOrder {
    const placed = this._placedOrders.get(orderId.value());
    if (!placed) {
      throw new UnknownOrderError();
    }
    return placed;
  }

  private capturedPaymentOf(orderId: OrderId): CapturedPayment {
    const payment = this._capturedPayments.get(orderId.value());
    if (!payment) {
      throw new OrderNotPaidError();
    }
    return payment;
  }

  private holdOf(orderId: OrderId): Hold {
    const hold = this._holds.get(orderId.value());
    if (!hold) {
      throw new UnknownOrderError();
    }
    return hold;
  }

  private orderPlaced(held: HeldOrder, placedAt: Instant, answerBy: Instant): OrderPlaced {
    return {
      type: 'OrderPlaced',
      payload: {
        marketId: this._day.marketId().value(),
        date: this._day.date().value(),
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

  private orderAccepted(order: PlacedOrder, acceptedAt: Instant): OrderAccepted {
    return {
      type: 'OrderAccepted',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: order.id.value(), ...order.hold, acceptedAt: acceptedAt.value() },
      version: 1,
    };
  }

  private unusedCodeFrom(codes: CollectionCodes): CollectionCode {
    const code = codes.next();
    return this._paidOrdersByCode.has(code.value()) ? this.unusedCodeFrom(codes) : code;
  }

  private orderRefused(order: PlacedOrder, refusedAt: Instant): OrderRefused {
    return {
      type: 'OrderRefused',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: order.id.value(), ...order.hold, refusedAt: refusedAt.value() },
      version: 1,
    };
  }

  private orderCancelled(order: PlacedOrder, cancelledAt: Instant): OrderCancelled {
    return {
      type: 'OrderCancelled',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: order.id.value(), ...order.hold, cancelledAt: cancelledAt.value() },
      version: 1,
    };
  }

  private orderExpired(order: PlacedOrder, expiredAt: Instant): OrderExpired {
    return {
      type: 'OrderExpired',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: order.id.value(), ...order.hold, expiredAt: expiredAt.value() },
      version: 1,
    };
  }

  private orderWithdrawn(order: PlacedOrder, withdrawnAt: Instant): OrderWithdrawn {
    return {
      type: 'OrderWithdrawn',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: order.id.value(), ...order.hold, withdrawnAt: withdrawnAt.value() },
      version: 1,
    };
  }

  private paymentTaken(orderId: OrderId, code: CollectionCode, amount: Amount, takenAt: Instant): PaymentTaken {
    return {
      type: 'PaymentTaken',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: orderId.value(), code: code.value(), amount: amount.value(), takenAt: takenAt.value() },
      version: 1,
    };
  }

  private orderCollected(orderId: OrderId, collectedAt: Instant): OrderCollected {
    return {
      type: 'OrderCollected',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: orderId.value(), collectedAt: collectedAt.value() },
      version: 1,
    };
  }

  private orderCollectedWithoutCode(orderId: OrderId, collectedAt: Instant): OrderCollectedWithoutCode {
    return {
      type: 'OrderCollectedWithoutCode',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: orderId.value(), collectedAt: collectedAt.value() },
      version: 1,
    };
  }

  private dayClosedByHand(closedAt: Instant): DayClosedByHand {
    return {
      type: 'DayClosedByHand',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), closedAt: closedAt.value() },
      version: 1,
    };
  }

  private dayReopened(reopenedAt: Instant): DayReopened {
    return {
      type: 'DayReopened',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), reopenedAt: reopenedAt.value() },
      version: 1,
    };
  }

  private orderRefusedByClosing(order: PlacedOrder, refusedAt: Instant): OrderRefusedByClosing {
    return {
      type: 'OrderRefusedByClosing',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: order.id.value(), ...order.hold, refusedAt: refusedAt.value() },
      version: 1,
    };
  }

  private orderNotCollected(orderId: OrderId, notCollectedAt: Instant): OrderNotCollected {
    return {
      type: 'OrderNotCollected',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: orderId.value(), notCollectedAt: notCollectedAt.value() },
      version: 1,
    };
  }

  private orderForfeitedByVendor(order: PlacedOrder, forfeitedAt: Instant): OrderForfeitedByVendor {
    return {
      type: 'OrderForfeitedByVendor',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: order.id.value(), ...order.hold, forfeitedAt: forfeitedAt.value() },
      version: 1,
    };
  }

  private unmatchedCodeEntered(enteredAt: Instant): UnmatchedCodeEntered {
    return {
      type: 'UnmatchedCodeEntered',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), enteredAt: enteredAt.value() },
      version: 1,
    };
  }

  private paymentCapturedByHand(orderId: OrderId, { paymentId, accountId }: Hold, amount: Amount, capturedAt: Instant): PaymentCapturedByHand {
    return {
      type: 'PaymentCapturedByHand',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: orderId.value(), paymentId, accountId, amount: amount.value(), capturedAt: capturedAt.value() },
      version: 1,
    };
  }

  private paymentRefunded(orderId: OrderId, { paymentId }: Hold, refundId: RefundId, amount: Amount, refundedAt: Instant): PaymentRefunded {
    return {
      type: 'PaymentRefunded',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: orderId.value(), paymentId, refundId: refundId.value(), amount: amount.value(), refundedAt: refundedAt.value() },
      version: 1,
    };
  }

  private refundFailed(orderId: OrderId, { paymentId }: Hold, refundId: RefundId, amount: Amount, failedAt: Instant): RefundFailed {
    return {
      type: 'RefundFailed',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: orderId.value(), paymentId, refundId: refundId.value(), amount: amount.value(), failedAt: failedAt.value() },
      version: 1,
    };
  }

  private paymentDisputed(orderId: OrderId, { paymentId }: Hold, disputeId: DisputeId, amount: Amount, disputedAt: Instant): PaymentDisputed {
    return {
      type: 'PaymentDisputed',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: orderId.value(), paymentId, disputeId: disputeId.value(), amount: amount.value(), disputedAt: disputedAt.value() },
      version: 1,
    };
  }

  private disputeWon(orderId: OrderId, { paymentId }: Hold, disputeId: DisputeId, wonAt: Instant): DisputeWon {
    return {
      type: 'DisputeWon',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: orderId.value(), paymentId, disputeId: disputeId.value(), wonAt: wonAt.value() },
      version: 1,
    };
  }

  private disputeLost(orderId: OrderId, { paymentId }: Hold, disputeId: DisputeId, lostAt: Instant): DisputeLost {
    return {
      type: 'DisputeLost',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: orderId.value(), paymentId, disputeId: disputeId.value(), lostAt: lostAt.value() },
      version: 1,
    };
  }

  private orderRefundedInFull(orderId: OrderId, { paymentId }: Hold, refundedAt: Instant): OrderRefundedInFull {
    return {
      type: 'OrderRefundedInFull',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: orderId.value(), paymentId, refundedAt: refundedAt.value() },
      version: 1,
    };
  }

  private holdReleased(orderId: OrderId, { paymentId }: Hold, releasedAt: Instant): HoldReleased {
    return {
      type: 'HoldReleased',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: orderId.value(), paymentId, releasedAt: releasedAt.value() },
      version: 1,
    };
  }

  private orderReleased(orderId: OrderId, { paymentId }: Hold, releasedAt: Instant): OrderReleased {
    return {
      type: 'OrderReleased',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: orderId.value(), paymentId, releasedAt: releasedAt.value() },
      version: 1,
    };
  }

  private orderCapturedByHand(orderId: OrderId, { paymentId }: Hold, capturedAt: Instant): OrderCapturedByHand {
    return {
      type: 'OrderCapturedByHand',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: orderId.value(), paymentId, capturedAt: capturedAt.value() },
      version: 1,
    };
  }

  private orderDisputed(orderId: OrderId, { paymentId }: Hold, disputedAt: Instant): OrderDisputed {
    return {
      type: 'OrderDisputed',
      payload: { marketId: this._day.marketId().value(), date: this._day.date().value(), orderId: orderId.value(), paymentId, disputedAt: disputedAt.value() },
      version: 1,
    };
  }

  private orderNotPlaced(held: HeldOrder, reason: RefusalReason, notPlacedAt: Instant): OrderNotPlaced {
    return {
      type: 'OrderNotPlaced',
      payload: {
        marketId: this._day.marketId().value(),
        date: this._day.date().value(),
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
