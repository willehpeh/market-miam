import { RefundId } from './refund-id';
import { DisputeId } from './dispute-id';
import { UnknownRefundError } from './unknown-refund.error';
import { UnknownDisputeError } from './unknown-dispute.error';

export class CapturedPayment {
  private readonly _refunds = new Map<string, number>();
  private readonly _failedRefunds = new Set<string>();
  private readonly _disputes = new Set<string>();
  private readonly _closedDisputes = new Set<string>();

  constructor(private readonly _amount: number) {}

  refund(refundId: RefundId, amount: number) {
    this._refunds.set(refundId.value(), amount);
  }

  failRefund(refundId: RefundId) {
    this._failedRefunds.add(refundId.value());
  }

  hasFailedRefund(refundId: RefundId): boolean {
    if (!this.hasRefund(refundId)) {
      throw new UnknownRefundError();
    }
    return this._failedRefunds.has(refundId.value());
  }

  hasRefund(refundId: RefundId): boolean {
    return this._refunds.has(refundId.value());
  }

  dispute(disputeId: DisputeId) {
    this._disputes.add(disputeId.value());
  }

  hasDispute(disputeId: DisputeId): boolean {
    return this._disputes.has(disputeId.value());
  }

  closeDispute(disputeId: DisputeId) {
    this._closedDisputes.add(disputeId.value());
  }

  hasClosedDispute(disputeId: DisputeId): boolean {
    if (!this.hasDispute(disputeId)) {
      throw new UnknownDisputeError();
    }
    return this._closedDisputes.has(disputeId.value());
  }

  isRefundedInFull(): boolean {
    return this.refunded() >= this._amount;
  }

  private refunded(): number {
    return [...this._refunds]
      .filter(([refundId]) => !this._failedRefunds.has(refundId))
      .reduce((total, [, amount]) => total + amount, 0);
  }
}
