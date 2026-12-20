import { Amount } from './amount';
import { CapturedPayment } from './captured-payment';
import { OrderId } from './order-id';
import { OrderNotPaidError } from './order-not-paid.error';
import { Hold } from './placed-order';
import { UnknownOrderError } from './unknown-order.error';

export class PaymentLedger {
  private readonly _holds = new Map<string, Hold>();
  private readonly _capturedPayments = new Map<string, CapturedPayment>();
  private readonly _releasedHolds = new Set<string>();

  hold(orderId: OrderId, hold: Hold) {
    this._holds.set(orderId.value(), hold);
  }

  capture(orderId: OrderId, amount: Amount) {
    this._capturedPayments.set(orderId.value(), new CapturedPayment(amount));
  }

  release(orderId: OrderId) {
    this._releasedHolds.add(orderId.value());
  }

  hasHoldFor(orderId: OrderId): boolean {
    return this._holds.has(orderId.value());
  }

  hasCaptured(orderId: OrderId): boolean {
    return this._capturedPayments.has(orderId.value());
  }

  hasReleased(orderId: OrderId): boolean {
    return this._releasedHolds.has(orderId.value());
  }

  holdOf(orderId: OrderId): Hold {
    const hold = this._holds.get(orderId.value());
    if (!hold) {
      throw new UnknownOrderError();
    }
    return hold;
  }

  capturedPaymentOf(orderId: OrderId): CapturedPayment {
    const payment = this._capturedPayments.get(orderId.value());
    if (!payment) {
      throw new OrderNotPaidError();
    }
    return payment;
  }
}
