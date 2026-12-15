import { PaymentAccountId, RefundId } from '@market-miam/ordering';

export class RefundNotFoundAtStripeError extends Error {
  override readonly name = 'RefundNotFoundAtStripeError';

  constructor(accountId: PaymentAccountId, refundId: RefundId, status: number) {
    super(`Stripe has no refund ${refundId.value()} on ${accountId.value()} (${status}), which only a bug in Market Miam names`);
  }
}
