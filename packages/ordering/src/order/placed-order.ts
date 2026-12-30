import { Instant } from '@market-miam/common';
import { Amount } from './amount';
import { CheckedOutOrder } from './checked-out-order';
import { CollectionCode } from './collection-code';
import { OrderAccepted, OrderCancelled, OrderCapturedByHand, OrderCollected, OrderCollectedWithoutCode, OrderDisputed, OrderExpired, OrderForfeitedByVendor, OrderNotCollected, OrderRefundedInFull, OrderRefused, OrderRefusedByClosing, OrderRefusedForSoldOutDish, OrderReleased, OrderWithdrawn, PaymentTaken } from './events';
import { OrderClosedError, OrderClosure } from './order-closed.error';
import { OrderAlreadyAcceptedError } from './order-already-accepted.error';
import { OrderNotPaidError } from './order-not-paid.error';
import { OrderEnding } from './order-ending';
import { OrderContents, OrderForCustomer, OrderProgress, RanOut } from './order-for-customer';
import { OrderBookChildEntity } from './order-book-child-entity';
import { OrderId } from './order-id';
import { Collected } from './order-state';
import { CapturedPayment } from './captured-payment';
import { Receipt } from './receipt';
import { RefundId } from './refund-id';
import { OrderAtTheStall } from './order-at-the-stall';
import { VendorMarketDay } from './vendor-market-day';
import { SoldOut } from './sold-out';
import { OrderLine } from './order-line';

export type Hold = { paymentId: string; accountId: string };

export type PlacedOrderEvent =
  | OrderAccepted
  | OrderRefused
  | OrderCancelled
  | OrderExpired
  | OrderWithdrawn
  | OrderRefusedByClosing
  | OrderRefusedForSoldOutDish
  | OrderCapturedByHand
  | OrderReleased
  | PaymentTaken
  | OrderCollected
  | OrderCollectedWithoutCode
  | OrderNotCollected
  | OrderForfeitedByVendor
  | OrderRefundedInFull
  | OrderDisputed;

export class PlacedOrder implements CheckedOutOrder, OrderBookChildEntity {
  private _accepted = false;
  private _closure?: OrderClosure;
  private _ranOut?: RanOut;
  private _code?: string;
  private _collected?: Collected;
  private _notCollected = false;
  private _ending?: OrderEnding;
  private readonly _endingRefunds = new Set<string>();
  private _raisedEvents: PlacedOrderEvent[] = [];

  constructor(
    private readonly _day: VendorMarketDay,
    private readonly _id: OrderId,
    private readonly _hold: Hold,
    private readonly _answerBy: Instant,
    private readonly _receipt: Receipt,
    private readonly _lines: OrderLine[],
    readonly atTheStall: OrderAtTheStall,
    readonly customerEmail: string,
  ) {}

  accept(acceptedAt: Instant) {
    if (this._accepted) {
      return;
    }
    this.refuseAnswerIfClosedAt(acceptedAt);
    this._raisedEvents.push({
      type: 'OrderAccepted',
      payload: { ...this._day.marketDay(), orderId: this._id.value(), ...this._hold, acceptedAt: acceptedAt.value() },
      version: 1,
    });
  }

  refuse(refusedAt: Instant) {
    if (this.isClosed('refused')) {
      return;
    }
    this.refuseIfAccepted();
    this.refuseAnswerIfClosedAt(refusedAt);
    this._raisedEvents.push({
      type: 'OrderRefused',
      payload: { ...this._day.marketDay(), orderId: this._id.value(), ...this._hold, refusedAt: refusedAt.value() },
      version: 1,
    });
  }

  cancel(cancelledAt: Instant) {
    if (this.isClosed('cancelled')) {
      return;
    }
    this.refuseIfAccepted();
    this.refuseAnswerIfClosedAt(cancelledAt);
    this._raisedEvents.push({
      type: 'OrderCancelled',
      payload: { ...this._day.marketDay(), orderId: this._id.value(), ...this._hold, cancelledAt: cancelledAt.value() },
      version: 1,
    });
  }

  expire(expiredAt: Instant) {
    if (!this.isOverdueAt(expiredAt)) {
      return;
    }
    this._raisedEvents.push({
      type: 'OrderExpired',
      payload: { ...this._day.marketDay(), orderId: this._id.value(), ...this._hold, expiredAt: expiredAt.value() },
      version: 1,
    });
  }

  withdraw(withdrawnAt: Instant) {
    if (!this.awaitsAnswer()) {
      return;
    }
    this._raisedEvents.push({
      type: 'OrderWithdrawn',
      payload: { ...this._day.marketDay(), orderId: this._id.value(), ...this._hold, withdrawnAt: withdrawnAt.value() },
      version: 1,
    });
  }

  refuseByClosing(refusedAt: Instant) {
    if (!this.awaitsAnswerAt(refusedAt)) {
      return;
    }
    this._raisedEvents.push({
      type: 'OrderRefusedByClosing',
      payload: { ...this._day.marketDay(), orderId: this._id.value(), ...this._hold, refusedAt: refusedAt.value() },
      version: 1,
    });
  }

  refuseForSoldOutDish(soldOut: SoldOut, refusedAt: Instant) {
    const line = this._lines.find((line) => soldOut.isOn(line));
    if (!this.awaitsAnswerAt(refusedAt) || !this.wasPlacedBefore(refusedAt) || !line) {
      return;
    }
    this._raisedEvents.push({
      type: 'OrderRefusedForSoldOutDish',
      payload: { ...this._day.marketDay(), orderId: this._id.value(), ...this._hold, soldOut: soldOut.namedOn(line), refusedAt: refusedAt.value() },
      version: 1,
    });
  }

  pay(code: CollectionCode, amount: Amount, takenAt: Instant) {
    this._raisedEvents.push({
      type: 'PaymentTaken',
      payload: { ...this._day.marketDay(), orderId: this._id.value(), code: code.value(), amount: amount.value(), takenAt: takenAt.value() },
      version: 1,
    });
  }

  captureByHand(capturedAt: Instant) {
    if (!this.isOpen()) {
      return;
    }
    this._raisedEvents.push({
      type: 'OrderCapturedByHand',
      payload: { ...this._day.marketDay(), orderId: this._id.value(), paymentId: this._hold.paymentId, capturedAt: capturedAt.value() },
      version: 1,
    });
  }

  release(releasedAt: Instant) {
    if (!this.isOpen()) {
      return;
    }
    this._raisedEvents.push({
      type: 'OrderReleased',
      payload: { ...this._day.marketDay(), orderId: this._id.value(), paymentId: this._hold.paymentId, releasedAt: releasedAt.value() },
      version: 1,
    });
  }

  collect(collectedAt: Instant) {
    this._raisedEvents.push({
      type: 'OrderCollected',
      payload: { ...this._day.marketDay(), orderId: this._id.value(), collectedAt: collectedAt.value() },
      version: 1,
    });
  }

  handOverWithoutCode(collectedAt: Instant) {
    if (this.isCollected()) {
      return;
    }
    this.refuseHandOverIfNotCollectable();
    this._raisedEvents.push({
      type: 'OrderCollectedWithoutCode',
      payload: { ...this._day.marketDay(), orderId: this._id.value(), collectedAt: collectedAt.value() },
      version: 1,
    });
  }

  leaveUncollected(notCollectedAt: Instant) {
    if (!this.awaitsCollection()) {
      return;
    }
    this._raisedEvents.push({
      type: 'OrderNotCollected',
      payload: { ...this._day.marketDay(), orderId: this._id.value(), notCollectedAt: notCollectedAt.value() },
      version: 1,
    });
  }

  forfeit(forfeitedAt: Instant) {
    if (!this.awaitsCollection()) {
      return;
    }
    this._raisedEvents.push({
      type: 'OrderForfeitedByVendor',
      payload: { ...this._day.marketDay(), orderId: this._id.value(), ...this._hold, forfeitedAt: forfeitedAt.value() },
      version: 1,
    });
  }

  refundInFull(refundedAt: Instant) {
    if (!this.isCollectable()) {
      return;
    }
    this._raisedEvents.push({
      type: 'OrderRefundedInFull',
      payload: { ...this._day.marketDay(), orderId: this._id.value(), paymentId: this._hold.paymentId, refundedAt: refundedAt.value() },
      version: 1,
    });
  }

  dispute(disputedAt: Instant) {
    if (!this.isCollectable()) {
      return;
    }
    this._raisedEvents.push({
      type: 'OrderDisputed',
      payload: { ...this._day.marketDay(), orderId: this._id.value(), paymentId: this._hold.paymentId, disputedAt: disputedAt.value() },
      version: 1,
    });
  }

  raisedEvents(): PlacedOrderEvent[] {
    return this._raisedEvents.slice();
  }

  purgeRaisedEvents() {
    this._raisedEvents = [];
  }

  apply(event: PlacedOrderEvent): void {
    switch (event.type) {
      case 'OrderAccepted':
        this._accepted = true;
        break;
      case 'OrderRefused':
        this._closure = 'refused';
        break;
      case 'OrderRefusedForSoldOutDish':
        this._closure = 'refused';
        this._ranOut = { name: event.payload.soldOut.name, variant: event.payload.soldOut.variant };
        break;
      case 'OrderCancelled':
        this._closure = 'cancelled';
        break;
      case 'OrderExpired':
        this._closure = 'expired';
        break;
      case 'OrderWithdrawn':
        this._closure = 'withdrawn';
        break;
      case 'OrderRefusedByClosing':
        this._closure = 'refused-by-closing';
        break;
      case 'OrderCapturedByHand':
        this._closure = 'captured-by-hand';
        break;
      case 'OrderReleased':
        this._closure = 'released';
        break;
      case 'PaymentTaken':
        this._code = event.payload.code;
        break;
      case 'OrderCollected':
        this._collected = 'collected';
        break;
      case 'OrderCollectedWithoutCode':
        this._collected = 'collected-without-code';
        break;
      case 'OrderNotCollected':
        this._notCollected = true;
        break;
      case 'OrderForfeitedByVendor':
        this._ending = 'forfeited';
        break;
      case 'OrderRefundedInFull':
        this._ending = 'refunded';
        break;
      case 'OrderDisputed':
        this._ending = 'disputed';
        break;
    }
  }

  isAccepted(): boolean {
    return this._accepted;
  }

  refund(refundId: RefundId, payment: CapturedPayment) {
    if (this.isEndedForRefund() || (this.isCollectable() && payment.isRefundedInFull())) {
      this._endingRefunds.add(refundId.value());
    }
  }

  isEndedWith(refundId: RefundId): boolean {
    return this._endingRefunds.has(refundId.value());
  }

  reasonNotCollectable(): 'already-collected' | OrderEnding | undefined {
    return this.isCollected() ? 'already-collected' : this._ending;
  }

  receipt(): Receipt {
    this.refuseIfNotPaid();
    return this._receipt;
  }

  forCustomerAt(at: Instant): OrderForCustomer {
    return { ...this.progressAt(at), ...this.contents() };
  }

  private progressAt(at: Instant): OrderProgress {
    if (this._ranOut) {
      return { state: 'refused', soldOut: this._ranOut };
    }
    const closure = this._closure ?? this._ending;
    if (closure) {
      return { state: closure };
    }
    if (this._collected) {
      return { state: this._collected };
    }
    if (this._code) {
      const state = this._notCollected ? 'not-collected' : 'paid';
      return this._day.isOverAt(at) ? { state } : { state, code: this._code };
    }
    if (this._accepted) {
      return { state: 'accepted' };
    }
    if (this.isPastAnswerByAt(at)) {
      return { state: 'expired' };
    }
    return { state: 'awaiting-answer', answerBy: this._answerBy.value(), minutesToAnswer: Math.ceil(at.secondsUntil(this._answerBy) / 60) };
  }

  private contents(): OrderContents {
    return {
      lines: this._receipt.lines.map(({ name, variant, quantity, total }) => ({ name, variant, quantity, total })),
      total: this._receipt.total,
    };
  }

  private isClosed(closure: OrderClosure): boolean {
    return this._closure === closure;
  }

  private isOpen(): boolean {
    return !this._closure;
  }

  private isCollected(): boolean {
    return this._collected !== undefined;
  }

  private awaitsAnswer(): boolean {
    return !this._accepted && this.isOpen();
  }

  private awaitsAnswerAt(at: Instant): boolean {
    return this.awaitsAnswer() && !this.isPastAnswerByAt(at);
  }

  private wasPlacedBefore(at: Instant): boolean {
    return new Instant(this._receipt.placedAt).isBefore(at);
  }

  private isOverdueAt(at: Instant): boolean {
    return this.awaitsAnswer() && this.isPastAnswerByAt(at);
  }

  private isCollectable(): boolean {
    return this._code !== undefined && !this.isCollected() && !this._ending;
  }

  private awaitsCollection(): boolean {
    return this.isCollectable() && !this._notCollected;
  }

  private refuseIfAccepted() {
    if (this._accepted) {
      throw new OrderAlreadyAcceptedError();
    }
  }

  private refuseAnswerIfClosedAt(at: Instant) {
    if (this._closure) {
      throw new OrderClosedError(this._closure);
    }
    if (this.isPastAnswerByAt(at)) {
      throw new OrderClosedError('expired');
    }
  }

  private refuseHandOverIfNotCollectable() {
    this.refuseIfNotPaid();
    if (this._ending) {
      throw new OrderClosedError(this._ending);
    }
  }

  private refuseIfNotPaid() {
    if (!this._code) {
      throw new OrderNotPaidError();
    }
  }

  private isEndedForRefund(): boolean {
    return this._ending === 'forfeited' || this.isClosed('captured-by-hand');
  }

  private isPastAnswerByAt(at: Instant): boolean {
    return this._answerBy.isBefore(at);
  }
}
