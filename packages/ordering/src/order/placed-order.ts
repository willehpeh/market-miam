import { Instant } from '@market-miam/common';
import { OrderAccepted } from './events';
import { OrderClosedError, OrderClosure } from './order-closed.error';
import { OrderAlreadyAcceptedError } from './order-already-accepted.error';
import { OrderNotPaidError } from './order-not-paid.error';
import { OrderEnding } from './order-ending';
import { OrderContents, OrderForCustomer, OrderProgress } from './order-for-customer';
import { OrderId } from './order-id';
import { Collected } from './order-state';
import { CapturedPayment } from './captured-payment';
import { Receipt } from './receipt';
import { RefundId } from './refund-id';
import { OrderAtTheStall } from './order-at-the-stall';
import { VendorMarketDay } from './vendor-market-day';

export type Hold = { paymentId: string; accountId: string };

export type PlacedOrderEvent = OrderAccepted;

export class PlacedOrder {
  private _accepted = false;
  private _closure?: OrderClosure;
  private _code?: string;
  private _collected?: Collected;
  private _notCollected = false;
  private _ending?: OrderEnding;
  private readonly _endingRefunds = new Set<string>();
  private _raisedEvents: PlacedOrderEvent[] = [];

  constructor(
    private readonly _day: VendorMarketDay,
    readonly id: OrderId,
    readonly hold: Hold,
    private readonly _answerBy: Instant,
    private readonly _receipt: Receipt,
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
      payload: { ...this._day.marketDay(), orderId: this.id.value(), ...this.hold, acceptedAt: acceptedAt.value() },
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
    }
  }

  close(closure: OrderClosure) {
    this._closure = closure;
  }

  pay(code: string) {
    this._code = code;
  }

  collect(collected: Collected) {
    this._collected = collected;
  }

  leaveUncollected() {
    this._notCollected = true;
  }

  end(ending: OrderEnding) {
    this._ending = ending;
  }

  isAccepted(): boolean {
    return this._accepted;
  }

  isClosed(closure: OrderClosure): boolean {
    return this._closure === closure;
  }

  isOpen(): boolean {
    return !this._closure;
  }

  isCollected(): boolean {
    return this._collected !== undefined;
  }

  awaitsAnswer(): boolean {
    return !this._accepted && this.isOpen();
  }

  awaitsAnswerAt(at: Instant): boolean {
    return this.awaitsAnswer() && !this.isPastAnswerByAt(at);
  }

  isOverdueAt(at: Instant): boolean {
    return this.awaitsAnswer() && this.isPastAnswerByAt(at);
  }

  refund(refundId: RefundId, payment: CapturedPayment) {
    if (this.isEndedForRefund() || (this.isCollectable() && payment.isRefundedInFull())) {
      this._endingRefunds.add(refundId.value());
    }
  }

  isEndedWith(refundId: RefundId): boolean {
    return this._endingRefunds.has(refundId.value());
  }

  isCollectable(): boolean {
    return this._code !== undefined && !this.isCollected() && !this._ending;
  }

  awaitsCollection(): boolean {
    return this.isCollectable() && !this._notCollected;
  }

  reasonNotCollectable(): 'already-collected' | OrderEnding | undefined {
    return this.isCollected() ? 'already-collected' : this._ending;
  }

  receipt(): Receipt {
    this.refuseIfNotPaid();
    return this._receipt;
  }

  refuseIfAccepted() {
    if (this._accepted) {
      throw new OrderAlreadyAcceptedError();
    }
  }

  refuseAnswerIfClosedAt(at: Instant) {
    if (this._closure) {
      throw new OrderClosedError(this._closure);
    }
    if (this.isPastAnswerByAt(at)) {
      throw new OrderClosedError('expired');
    }
  }

  refuseHandOverIfNotCollectable() {
    this.refuseIfNotPaid();
    if (this._ending) {
      throw new OrderClosedError(this._ending);
    }
  }

  forCustomerAt(at: Instant, day: VendorMarketDay): OrderForCustomer {
    return { ...this.progressAt(at, day), ...this.contents() };
  }

  private progressAt(at: Instant, day: VendorMarketDay): OrderProgress {
    const closure = this._closure ?? this._ending;
    if (closure) {
      return { state: closure };
    }
    if (this._collected) {
      return { state: this._collected };
    }
    if (this._code) {
      const state = this._notCollected ? 'not-collected' : 'paid';
      return day.isOverAt(at) ? { state } : { state, code: this._code };
    }
    if (this._accepted) {
      return { state: 'accepted' };
    }
    return { state: this.isPastAnswerByAt(at) ? 'expired' : 'awaiting-answer' };
  }

  private contents(): OrderContents {
    return {
      lines: this._receipt.lines.map(({ name, variant, quantity, total }) => ({ name, variant, quantity, total })),
      total: this._receipt.total,
    };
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
