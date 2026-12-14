import { RefundId } from './refund-id';

export class CapturedPayment {
  private readonly _refunds = new Map<string, number>();

  constructor(private readonly _amount: number) {}

  refund(refundId: RefundId, amount: number) {
    this._refunds.set(refundId.value(), amount);
  }

  hasRefund(refundId: RefundId): boolean {
    return this._refunds.has(refundId.value());
  }

  isRefundedInFull(): boolean {
    return [...this._refunds.values()].reduce((total, amount) => total + amount, 0) >= this._amount;
  }
}
