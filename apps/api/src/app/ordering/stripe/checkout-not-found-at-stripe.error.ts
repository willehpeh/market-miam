import { CheckoutId, PaymentAccountId } from '@market-miam/ordering';

export class CheckoutNotFoundAtStripeError extends Error {
  override readonly name = 'CheckoutNotFoundAtStripeError';

  constructor(accountId: PaymentAccountId, checkoutId: CheckoutId, status: number) {
    super(`Stripe has no page ${checkoutId.value()} on ${accountId.value()} (${status}), which only a bug in Market Miam names`);
  }
}
