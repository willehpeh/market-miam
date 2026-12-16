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
import { OrderAlreadyAcceptedError } from './order-already-accepted.error';
import { OrderClosedError, OrderClosure } from './order-closed.error';
import { OrderNotPaidError } from './order-not-paid.error';
import { VendorMarketDay } from './vendor-market-day';
import { Receipt } from './receipt';
import { CodeEntry } from './code-entry';
import { RefundId } from './refund-id';
import { DisputeId } from './dispute-id';
import { CapturedPayment } from './captured-payment';
import { OrderEnding } from './order-ending';
import { Amount } from './amount';
import { Collected, OrderForCustomer } from './order-for-customer';

type Hold = { paymentId: string; accountId: string };
type PlacedOrder = Hold & { answerBy: Instant; receipt: Receipt };

export class OrderBook extends Aggregate {
  private readonly _holds = new Map<string, Hold>();
  private readonly _placedOrders = new Map<string, PlacedOrder>();
  private readonly _acceptedOrders = new Set<string>();
  private readonly _closures = new Map<string, OrderClosure>();
  private readonly _paidOrdersByCode = new Map<string, OrderId>();
  private readonly _paidOrders = new Map<string, string>();
  private readonly _releasedHolds = new Set<string>();
  private readonly _collectedOrders = new Map<string, Collected>();
  private readonly _noShows = new Set<string>();
  private readonly _endedOrders = new Map<string, OrderEnding>();
  private readonly _capturedPayments = new Map<string, CapturedPayment>();
  private readonly _ordersNotPlaced = new Map<string, RefusalReason>();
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
    if (this._acceptedOrders.has(orderId.value())) {
      return;
    }
    this.raise(this.orderAccepted(orderId, this.orderAwaitingAnswer(orderId, acceptedAt), acceptedAt));
  }

  refuse(orderId: OrderId, refusedAt: Instant) {
    if (this._closures.get(orderId.value()) === 'refused') {
      return;
    }
    this.refuseIfAccepted(orderId);
    this.raise(this.orderRefused(orderId, this.orderAwaitingAnswer(orderId, refusedAt), refusedAt));
  }

  cancel(orderId: OrderId, cancelledAt: Instant) {
    if (this._closures.get(orderId.value()) === 'cancelled') {
      return;
    }
    this.refuseIfAccepted(orderId);
    this.raise(this.orderCancelled(orderId, this.orderAwaitingAnswer(orderId, cancelledAt), cancelledAt));
  }

  expire(orderId: OrderId, expiredAt: Instant) {
    if (this.noLongerAwaitsAnswer(orderId)) {
      return;
    }
    const placed = this.placedOrder(orderId);
    if (!placed.answerBy.isBefore(expiredAt)) {
      return;
    }
    this.raise(this.orderExpired(orderId, placed, expiredAt));
  }

  withdraw(orderId: OrderId, withdrawnAt: Instant) {
    if (this.noLongerAwaitsAnswer(orderId)) {
      return;
    }
    this.raise(this.orderWithdrawn(orderId, this.placedOrder(orderId), withdrawnAt));
  }

  closeByHand(closedAt: Instant) {
    if (this._placedOrders.size === 0 || this._closedByHand) {
      return;
    }
    this.raise(this.dayClosedByHand(closedAt));
    this.placedOrderIds()
      .filter((orderId) => this.awaitsAnswerAt(orderId, closedAt))
      .forEach((orderId) => this.raise(this.orderRefusedByClosing(orderId, this.placedOrder(orderId), closedAt)));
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
    this.placedOrderIds()
      .filter((orderId) => this.awaitsCollection(orderId))
      .forEach((orderId) => this.raise(forfeited
        ? this.orderForfeitedByVendor(orderId, this.placedOrder(orderId), endedAt)
        : this.orderNotCollected(orderId, endedAt)));
  }

  recordPayment(orderId: OrderId, codes: CollectionCodes, amount: Amount, takenAt: Instant) {
    if (this._capturedPayments.has(orderId.value())) {
      return;
    }
    if (!this._acceptedOrders.has(orderId.value())) {
      const hold = this.holdOf(orderId);
      this.raise(this.paymentCapturedByHand(orderId, hold, amount, takenAt));
      if (this.isOpen(orderId)) {
        this.raise(this.orderCapturedByHand(orderId, hold, takenAt));
      }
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
    if (this.isCollectable(orderId.value()) && payment.isRefundedInFull()) {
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
    const collectable = this.isCollectable(orderId.value());
    this.raise(this.paymentDisputed(orderId, hold, disputeId, amount, disputedAt));
    if (collectable) {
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
    const orderId = this._paidOrdersByCode.get(code.value());
    if (!orderId) {
      this.raise(this.unmatchedCodeEntered(enteredAt));
      return { outcome: 'unmatched' };
    }
    if (this._collectedOrders.has(orderId.value())) {
      return { outcome: 'already-collected', orderId };
    }
    const ending = this._endedOrders.get(orderId.value());
    if (ending) {
      return { outcome: ending, orderId };
    }
    this.raise(this.orderCollected(orderId, enteredAt));
    return { outcome: 'collected', orderId };
  }

  handOverWithoutCode(orderId: OrderId, collectedAt: Instant) {
    if (this._collectedOrders.has(orderId.value())) {
      return;
    }
    this.refuseIfNotPaid(orderId);
    this.refuseIfEnded(orderId);
    this.raise(this.orderCollectedWithoutCode(orderId, collectedAt));
  }

  recordHoldRelease(orderId: OrderId, releasedAt: Instant) {
    const hold = this._holds.get(orderId.value());
    if (!hold || this._releasedHolds.has(orderId.value())) {
      return;
    }
    this.raise(this.holdReleased(orderId, hold, releasedAt));
    if (this.isOpen(orderId)) {
      this.raise(this.orderReleased(orderId, hold, releasedAt));
    }
  }

  receiptFor(orderId: OrderId): Receipt {
    this.refuseIfNotPaid(orderId);
    return this.placedOrder(orderId).receipt;
  }

  orderForCustomer(orderId: OrderId, at: Instant): OrderForCustomer {
    const notPlaced = this._ordersNotPlaced.get(orderId.value());
    if (notPlaced) {
      return { state: 'not-placed', reason: notPlaced };
    }
    const closure = this._closures.get(orderId.value()) ?? this._endedOrders.get(orderId.value());
    if (closure) {
      return { state: closure };
    }
    const collected = this._collectedOrders.get(orderId.value());
    if (collected) {
      return { state: collected };
    }
    const code = this._paidOrders.get(orderId.value());
    if (code) {
      const state = this._noShows.has(orderId.value()) ? 'not-collected' : 'paid';
      return this._day.isOverAt(at) ? { state } : { state, code };
    }
    if (this._acceptedOrders.has(orderId.value())) {
      return { state: 'accepted' };
    }
    if (this.placedOrder(orderId).answerBy.isBefore(at)) {
      return { state: 'expired' };
    }
    return { state: 'awaiting-answer' };
  }

  streamId(): string {
    return `ordering-order-book/${this._day.id()}`;
  }

  apply(event: OrderEvent): void {
    switch (event.type) {
      case 'OrderPlaced':
        this._holds.set(event.payload.orderId, { paymentId: event.payload.paymentId, accountId: event.payload.accountId });
        this._placedOrders.set(event.payload.orderId, {
          answerBy: new Instant(event.payload.answerBy),
          paymentId: event.payload.paymentId,
          accountId: event.payload.accountId,
          receipt: new Receipt(event.payload),
        });
        break;
      case 'OrderNotPlaced':
        this._holds.set(event.payload.orderId, { paymentId: event.payload.paymentId, accountId: event.payload.accountId });
        this._ordersNotPlaced.set(event.payload.orderId, event.payload.reason);
        break;
      case 'OrderAccepted':
        this._acceptedOrders.add(event.payload.orderId);
        break;
      case 'OrderRefused':
        this._closures.set(event.payload.orderId, 'refused');
        break;
      case 'OrderCancelled':
        this._closures.set(event.payload.orderId, 'cancelled');
        break;
      case 'OrderExpired':
        this._closures.set(event.payload.orderId, 'expired');
        break;
      case 'OrderWithdrawn':
        this._closures.set(event.payload.orderId, 'withdrawn');
        break;
      case 'PaymentTaken':
        this._paidOrdersByCode.set(event.payload.code, new OrderId(event.payload.orderId));
        this._paidOrders.set(event.payload.orderId, event.payload.code);
        this._capturedPayments.set(event.payload.orderId, new CapturedPayment(new Amount(event.payload.amount)));
        break;
      case 'PaymentCapturedByHand':
        this._capturedPayments.set(event.payload.orderId, new CapturedPayment(new Amount(event.payload.amount)));
        break;
      case 'OrderCapturedByHand':
        this._closures.set(event.payload.orderId, 'captured-by-hand');
        break;
      case 'HoldReleased':
        this._releasedHolds.add(event.payload.orderId);
        break;
      case 'OrderReleased':
        this._closures.set(event.payload.orderId, 'released');
        break;
      case 'OrderCollected':
        this._collectedOrders.set(event.payload.orderId, 'collected');
        break;
      case 'OrderCollectedWithoutCode':
        this._collectedOrders.set(event.payload.orderId, 'collected-without-code');
        break;
      case 'DayClosedByHand':
        this._closedByHand = true;
        break;
      case 'OrderRefusedByClosing':
        this._closures.set(event.payload.orderId, 'refused-by-closing');
        break;
      case 'DayReopened':
        this._closedByHand = false;
        break;
      case 'OrderNotCollected':
        this._noShows.add(event.payload.orderId);
        break;
      case 'OrderForfeitedByVendor':
        this._endedOrders.set(event.payload.orderId, 'forfeited');
        break;
      case 'PaymentRefunded':
        this.capturedPaymentOf(new OrderId(event.payload.orderId)).refund(new RefundId(event.payload.refundId), new Amount(event.payload.amount));
        break;
      case 'OrderRefundedInFull':
        this._endedOrders.set(event.payload.orderId, 'refunded');
        break;
      case 'RefundFailed':
        this.capturedPaymentOf(new OrderId(event.payload.orderId)).failRefund(new RefundId(event.payload.refundId));
        break;
      case 'PaymentDisputed':
        this.capturedPaymentOf(new OrderId(event.payload.orderId)).dispute(new DisputeId(event.payload.disputeId));
        this.endIfCollectable(event.payload.orderId, 'disputed');
        break;
      case 'DisputeWon':
      case 'DisputeLost':
        this.capturedPaymentOf(new OrderId(event.payload.orderId)).closeDispute(new DisputeId(event.payload.disputeId));
        break;
      case 'UnmatchedCodeEntered':
      case 'OrderDisputed':
        break;
    }
  }

  private endIfCollectable(orderId: string, ending: OrderEnding) {
    if (this.isCollectable(orderId)) {
      this._endedOrders.set(orderId, ending);
    }
  }

  private orderPlaced(held: HeldOrder, placedAt: Instant, answerBy: Instant): OrderPlaced {
    return {
      type: 'OrderPlaced',
      payload: {
        ...this._day.value(),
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

  private orderAccepted(orderId: OrderId, { paymentId, accountId }: PlacedOrder, acceptedAt: Instant): OrderAccepted {
    return {
      type: 'OrderAccepted',
      payload: {
        ...this._day.value(),
        orderId: orderId.value(),
        paymentId,
        accountId,
        acceptedAt: acceptedAt.value(),
      },
      version: 1,
    };
  }

  private orderAwaitingAnswer(orderId: OrderId, at: Instant): PlacedOrder {
    this.refuseIfClosed(orderId);
    const placed = this.placedOrder(orderId);
    if (placed.answerBy.isBefore(at)) {
      throw new OrderClosedError('expired');
    }
    return placed;
  }

  private isOpen(orderId: OrderId): boolean {
    return this._placedOrders.has(orderId.value()) && !this._closures.has(orderId.value());
  }

  private noLongerAwaitsAnswer(orderId: OrderId): boolean {
    return this._acceptedOrders.has(orderId.value()) || this._closures.has(orderId.value());
  }

  private placedOrderIds(): OrderId[] {
    return [...this._placedOrders.keys()].map((id) => new OrderId(id));
  }

  private awaitsAnswerAt(orderId: OrderId, at: Instant): boolean {
    return !this.noLongerAwaitsAnswer(orderId) && !this.placedOrder(orderId).answerBy.isBefore(at);
  }

  private awaitsCollection(orderId: OrderId): boolean {
    const id = orderId.value();
    return this.isCollectable(id) && !this._noShows.has(id);
  }

  private isCollectable(orderId: string): boolean {
    return this._paidOrders.has(orderId) && !this._collectedOrders.has(orderId) && !this._endedOrders.has(orderId);
  }

  private refuseIfEnded(orderId: OrderId) {
    const ending = this._endedOrders.get(orderId.value());
    if (ending) {
      throw new OrderClosedError(ending);
    }
  }

  private refuseIfAccepted(orderId: OrderId) {
    if (this._acceptedOrders.has(orderId.value())) {
      throw new OrderAlreadyAcceptedError();
    }
  }

  private refuseIfClosed(orderId: OrderId) {
    const closure = this._closures.get(orderId.value());
    if (closure) {
      throw new OrderClosedError(closure);
    }
  }

  private refuseIfNotPaid(orderId: OrderId) {
    if (!this._placedOrders.has(orderId.value())) {
      throw new UnknownOrderError();
    }
    if (!this._paidOrders.has(orderId.value())) {
      throw new OrderNotPaidError();
    }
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

  private placedOrder(orderId: OrderId): PlacedOrder {
    const placed = this._placedOrders.get(orderId.value());
    if (!placed) {
      throw new UnknownOrderError();
    }
    return placed;
  }

  private unusedCodeFrom(codes: CollectionCodes): CollectionCode {
    const code = codes.next();
    return this._paidOrdersByCode.has(code.value()) ? this.unusedCodeFrom(codes) : code;
  }

  private orderRefused(orderId: OrderId, { paymentId, accountId }: PlacedOrder, refusedAt: Instant): OrderRefused {
    return {
      type: 'OrderRefused',
      payload: { ...this._day.value(), orderId: orderId.value(), paymentId, accountId, refusedAt: refusedAt.value() },
      version: 1,
    };
  }

  private orderCancelled(orderId: OrderId, { paymentId, accountId }: PlacedOrder, cancelledAt: Instant): OrderCancelled {
    return {
      type: 'OrderCancelled',
      payload: { ...this._day.value(), orderId: orderId.value(), paymentId, accountId, cancelledAt: cancelledAt.value() },
      version: 1,
    };
  }

  private orderExpired(orderId: OrderId, { paymentId, accountId }: PlacedOrder, expiredAt: Instant): OrderExpired {
    return {
      type: 'OrderExpired',
      payload: { ...this._day.value(), orderId: orderId.value(), paymentId, accountId, expiredAt: expiredAt.value() },
      version: 1,
    };
  }

  private orderWithdrawn(orderId: OrderId, { paymentId, accountId }: PlacedOrder, withdrawnAt: Instant): OrderWithdrawn {
    return {
      type: 'OrderWithdrawn',
      payload: { ...this._day.value(), orderId: orderId.value(), paymentId, accountId, withdrawnAt: withdrawnAt.value() },
      version: 1,
    };
  }

  private paymentTaken(orderId: OrderId, code: CollectionCode, amount: Amount, takenAt: Instant): PaymentTaken {
    return {
      type: 'PaymentTaken',
      payload: { ...this._day.value(), orderId: orderId.value(), code: code.value(), amount: amount.value(), takenAt: takenAt.value() },
      version: 1,
    };
  }

  private orderCollected(orderId: OrderId, collectedAt: Instant): OrderCollected {
    return {
      type: 'OrderCollected',
      payload: { ...this._day.value(), orderId: orderId.value(), collectedAt: collectedAt.value() },
      version: 1,
    };
  }

  private orderCollectedWithoutCode(orderId: OrderId, collectedAt: Instant): OrderCollectedWithoutCode {
    return {
      type: 'OrderCollectedWithoutCode',
      payload: { ...this._day.value(), orderId: orderId.value(), collectedAt: collectedAt.value() },
      version: 1,
    };
  }

  private dayClosedByHand(closedAt: Instant): DayClosedByHand {
    return {
      type: 'DayClosedByHand',
      payload: { ...this._day.value(), closedAt: closedAt.value() },
      version: 1,
    };
  }

  private dayReopened(reopenedAt: Instant): DayReopened {
    return {
      type: 'DayReopened',
      payload: { ...this._day.value(), reopenedAt: reopenedAt.value() },
      version: 1,
    };
  }

  private orderRefusedByClosing(orderId: OrderId, { paymentId, accountId }: PlacedOrder, refusedAt: Instant): OrderRefusedByClosing {
    return {
      type: 'OrderRefusedByClosing',
      payload: { ...this._day.value(), orderId: orderId.value(), paymentId, accountId, refusedAt: refusedAt.value() },
      version: 1,
    };
  }

  private orderNotCollected(orderId: OrderId, notCollectedAt: Instant): OrderNotCollected {
    return {
      type: 'OrderNotCollected',
      payload: { ...this._day.value(), orderId: orderId.value(), notCollectedAt: notCollectedAt.value() },
      version: 1,
    };
  }

  private orderForfeitedByVendor(orderId: OrderId, { paymentId, accountId }: PlacedOrder, forfeitedAt: Instant): OrderForfeitedByVendor {
    return {
      type: 'OrderForfeitedByVendor',
      payload: { ...this._day.value(), orderId: orderId.value(), paymentId, accountId, forfeitedAt: forfeitedAt.value() },
      version: 1,
    };
  }

  private unmatchedCodeEntered(enteredAt: Instant): UnmatchedCodeEntered {
    return {
      type: 'UnmatchedCodeEntered',
      payload: { ...this._day.value(), enteredAt: enteredAt.value() },
      version: 1,
    };
  }

  private paymentCapturedByHand(orderId: OrderId, { paymentId, accountId }: Hold, amount: Amount, capturedAt: Instant): PaymentCapturedByHand {
    return {
      type: 'PaymentCapturedByHand',
      payload: { ...this._day.value(), orderId: orderId.value(), paymentId, accountId, amount: amount.value(), capturedAt: capturedAt.value() },
      version: 1,
    };
  }

  private paymentRefunded(orderId: OrderId, { paymentId }: Hold, refundId: RefundId, amount: Amount, refundedAt: Instant): PaymentRefunded {
    return {
      type: 'PaymentRefunded',
      payload: { ...this._day.value(), orderId: orderId.value(), paymentId, refundId: refundId.value(), amount: amount.value(), refundedAt: refundedAt.value() },
      version: 1,
    };
  }

  private refundFailed(orderId: OrderId, { paymentId }: Hold, refundId: RefundId, amount: Amount, failedAt: Instant): RefundFailed {
    return {
      type: 'RefundFailed',
      payload: { ...this._day.value(), orderId: orderId.value(), paymentId, refundId: refundId.value(), amount: amount.value(), failedAt: failedAt.value() },
      version: 1,
    };
  }

  private paymentDisputed(orderId: OrderId, { paymentId }: Hold, disputeId: DisputeId, amount: Amount, disputedAt: Instant): PaymentDisputed {
    return {
      type: 'PaymentDisputed',
      payload: { ...this._day.value(), orderId: orderId.value(), paymentId, disputeId: disputeId.value(), amount: amount.value(), disputedAt: disputedAt.value() },
      version: 1,
    };
  }

  private disputeWon(orderId: OrderId, { paymentId }: Hold, disputeId: DisputeId, wonAt: Instant): DisputeWon {
    return {
      type: 'DisputeWon',
      payload: { ...this._day.value(), orderId: orderId.value(), paymentId, disputeId: disputeId.value(), wonAt: wonAt.value() },
      version: 1,
    };
  }

  private disputeLost(orderId: OrderId, { paymentId }: Hold, disputeId: DisputeId, lostAt: Instant): DisputeLost {
    return {
      type: 'DisputeLost',
      payload: { ...this._day.value(), orderId: orderId.value(), paymentId, disputeId: disputeId.value(), lostAt: lostAt.value() },
      version: 1,
    };
  }

  private orderRefundedInFull(orderId: OrderId, { paymentId }: Hold, refundedAt: Instant): OrderRefundedInFull {
    return {
      type: 'OrderRefundedInFull',
      payload: { ...this._day.value(), orderId: orderId.value(), paymentId, refundedAt: refundedAt.value() },
      version: 1,
    };
  }

  private holdReleased(orderId: OrderId, { paymentId }: Hold, releasedAt: Instant): HoldReleased {
    return {
      type: 'HoldReleased',
      payload: { ...this._day.value(), orderId: orderId.value(), paymentId, releasedAt: releasedAt.value() },
      version: 1,
    };
  }

  private orderReleased(orderId: OrderId, { paymentId }: Hold, releasedAt: Instant): OrderReleased {
    return {
      type: 'OrderReleased',
      payload: { ...this._day.value(), orderId: orderId.value(), paymentId, releasedAt: releasedAt.value() },
      version: 1,
    };
  }

  private orderCapturedByHand(orderId: OrderId, { paymentId }: Hold, capturedAt: Instant): OrderCapturedByHand {
    return {
      type: 'OrderCapturedByHand',
      payload: { ...this._day.value(), orderId: orderId.value(), paymentId, capturedAt: capturedAt.value() },
      version: 1,
    };
  }

  private orderDisputed(orderId: OrderId, { paymentId }: Hold, disputedAt: Instant): OrderDisputed {
    return {
      type: 'OrderDisputed',
      payload: { ...this._day.value(), orderId: orderId.value(), paymentId, disputedAt: disputedAt.value() },
      version: 1,
    };
  }

  private orderNotPlaced(held: HeldOrder, reason: RefusalReason, notPlacedAt: Instant): OrderNotPlaced {
    return {
      type: 'OrderNotPlaced',
      payload: {
        ...this._day.value(),
        orderId: held.orderId.value(),
        lines: held.lines.map((line) => line.snapshot()),
        paymentId: held.paymentId.value(),
        accountId: held.accountId.value(),
        reason,
        notPlacedAt: notPlacedAt.value(),
      },
      version: 1,
    };
  }
}
