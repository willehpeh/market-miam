import { PaymentAccountId } from '@market-miam/ordering';

export class AccountClosedAtStripeError extends Error {
  override readonly name = 'AccountClosedAtStripeError';

  constructor(accountId: PaymentAccountId) {
    super(`The account ${accountId.value()} is closed at Stripe`);
  }
}
