import { DisputeId, PaymentAccountId } from '@market-miam/ordering';

export class DisputeNotFoundAtStripeError extends Error {
  override readonly name = 'DisputeNotFoundAtStripeError';

  constructor(accountId: PaymentAccountId, disputeId: DisputeId, status: number) {
    super(`Stripe has no dispute ${disputeId.value()} on ${accountId.value()} (${status}), which only a bug in Market Miam names`);
  }
}
