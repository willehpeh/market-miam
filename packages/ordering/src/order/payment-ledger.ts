import { Instant } from '@market-miam/common';
import { Amount } from './amount';
import { CapturedPayment } from './captured-payment';
import { DisputeId } from './dispute-id';
import { CaptureRefused, DisputeLost, DisputeWon, HoldReleased, PaymentCapturedByHand, PaymentDisputed, PaymentRefunded, RefundFailed } from './events';
import { OrderBookChildEntity } from './order-book-child-entity';
import { OrderId } from './order-id';
import { OrderNotPaidError } from './order-not-paid.error';
import { Hold } from './placed-order';
import { RefundId } from './refund-id';
import { UnknownOrderError } from './unknown-order.error';
import { VendorMarketDay } from './vendor-market-day';

export type PaymentLedgerEvent =
  | PaymentCapturedByHand
  | HoldReleased
  | PaymentRefunded
  | RefundFailed
  | PaymentDisputed
  | DisputeWon
  | DisputeLost
  | CaptureRefused;

export class PaymentLedger implements OrderBookChildEntity {
  private readonly _holds = new Map<string, Hold>();
  private readonly _capturedPayments = new Map<string, CapturedPayment>();
  private readonly _releasedHolds = new Set<string>();
  private _raisedEvents: PaymentLedgerEvent[] = [];

  constructor(private readonly _day: VendorMarketDay) {}

  hold(orderId: OrderId, hold: Hold) {
    this._holds.set(orderId.value(), hold);
  }

  capture(orderId: OrderId, amount: Amount) {
    this._capturedPayments.set(orderId.value(), new CapturedPayment(amount));
  }

  recordCaptureByHand(orderId: OrderId, amount: Amount, capturedAt: Instant) {
    const { paymentId, accountId } = this.holdOf(orderId);
    this._raisedEvents.push({
      type: 'PaymentCapturedByHand',
      payload: { ...this._day.marketDay(), orderId: orderId.value(), paymentId, accountId, amount: amount.value(), capturedAt: capturedAt.value() },
      version: 1,
    });
  }

  recordHoldRelease(orderId: OrderId, releasedAt: Instant) {
    const hold = this._holds.get(orderId.value());
    if (!hold || this._releasedHolds.has(orderId.value())) {
      return;
    }
    this._raisedEvents.push({
      type: 'HoldReleased',
      payload: { ...this._day.marketDay(), orderId: orderId.value(), paymentId: hold.paymentId, releasedAt: releasedAt.value() },
      version: 1,
    });
  }

  recordCaptureRefusal(orderId: OrderId, refusedAt: Instant) {
    const { paymentId } = this.holdOf(orderId);
    this._raisedEvents.push({
      type: 'CaptureRefused',
      payload: { ...this._day.marketDay(), orderId: orderId.value(), paymentId, refusedAt: refusedAt.value() },
      version: 1,
    });
  }

  recordRefund(orderId: OrderId, refundId: RefundId, amount: Amount, refundedAt: Instant) {
    const { paymentId } = this.holdOf(orderId);
    if (this.capturedPaymentOf(orderId).hasRefund(refundId)) {
      return;
    }
    this._raisedEvents.push({
      type: 'PaymentRefunded',
      payload: { ...this._day.marketDay(), orderId: orderId.value(), paymentId, refundId: refundId.value(), amount: amount.value(), refundedAt: refundedAt.value() },
      version: 1,
    });
  }

  recordRefundFailure(orderId: OrderId, refundId: RefundId, amount: Amount, failedAt: Instant) {
    const { paymentId } = this.holdOf(orderId);
    if (this.capturedPaymentOf(orderId).hasFailedRefund(refundId)) {
      return;
    }
    this._raisedEvents.push({
      type: 'RefundFailed',
      payload: { ...this._day.marketDay(), orderId: orderId.value(), paymentId, refundId: refundId.value(), amount: amount.value(), failedAt: failedAt.value() },
      version: 1,
    });
  }

  recordDispute(orderId: OrderId, disputeId: DisputeId, amount: Amount, disputedAt: Instant) {
    const { paymentId } = this.holdOf(orderId);
    if (this.capturedPaymentOf(orderId).hasDispute(disputeId)) {
      return;
    }
    this._raisedEvents.push({
      type: 'PaymentDisputed',
      payload: { ...this._day.marketDay(), orderId: orderId.value(), paymentId, disputeId: disputeId.value(), amount: amount.value(), disputedAt: disputedAt.value() },
      version: 1,
    });
  }

  recordDisputeWon(orderId: OrderId, disputeId: DisputeId, wonAt: Instant) {
    const { paymentId } = this.holdOf(orderId);
    if (this.capturedPaymentOf(orderId).hasClosedDispute(disputeId)) {
      return;
    }
    this._raisedEvents.push({
      type: 'DisputeWon',
      payload: { ...this._day.marketDay(), orderId: orderId.value(), paymentId, disputeId: disputeId.value(), wonAt: wonAt.value() },
      version: 1,
    });
  }

  recordDisputeLost(orderId: OrderId, disputeId: DisputeId, lostAt: Instant) {
    const { paymentId } = this.holdOf(orderId);
    if (this.capturedPaymentOf(orderId).hasClosedDispute(disputeId)) {
      return;
    }
    this._raisedEvents.push({
      type: 'DisputeLost',
      payload: { ...this._day.marketDay(), orderId: orderId.value(), paymentId, disputeId: disputeId.value(), lostAt: lostAt.value() },
      version: 1,
    });
  }

  raisedEvents(): PaymentLedgerEvent[] {
    return this._raisedEvents.slice();
  }

  purgeRaisedEvents() {
    this._raisedEvents = [];
  }

  apply(event: PaymentLedgerEvent): void {
    const orderId = new OrderId(event.payload.orderId);
    switch (event.type) {
      case 'PaymentCapturedByHand':
        this.capture(orderId, new Amount(event.payload.amount));
        break;
      case 'HoldReleased':
        this._releasedHolds.add(orderId.value());
        break;
      case 'PaymentRefunded':
        this.capturedPaymentOf(orderId).refund(new RefundId(event.payload.refundId), new Amount(event.payload.amount));
        break;
      case 'RefundFailed':
        this.capturedPaymentOf(orderId).failRefund(new RefundId(event.payload.refundId));
        break;
      case 'PaymentDisputed':
        this.capturedPaymentOf(orderId).dispute(new DisputeId(event.payload.disputeId));
        break;
      case 'DisputeWon':
      case 'DisputeLost':
        this.capturedPaymentOf(orderId).closeDispute(new DisputeId(event.payload.disputeId));
        break;
      case 'CaptureRefused':
        break;
    }
  }

  hasHoldFor(orderId: OrderId): boolean {
    return this._holds.has(orderId.value());
  }

  hasCaptured(orderId: OrderId): boolean {
    return this._capturedPayments.has(orderId.value());
  }

  isRefundedInFull(orderId: OrderId): boolean {
    return this.capturedPaymentOf(orderId).isRefundedInFull();
  }

  capturedPaymentOf(orderId: OrderId): CapturedPayment {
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
}
