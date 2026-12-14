import { PaymentAccountId, PaymentId } from '@market-miam/ordering';

export class PaymentNotFoundAtStripeError extends Error {
  override readonly name = 'PaymentNotFoundAtStripeError';

  constructor(accountId: PaymentAccountId, paymentId: PaymentId, status: number) {
    super(`Stripe has no payment ${paymentId.value()} on ${accountId.value()} (${status}), which only a bug in Market Miam names`);
  }
}
