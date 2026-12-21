export class AccountReadRefusedByStripeError extends Error {
  override readonly name = 'AccountReadRefusedByStripeError';

  constructor(status: number, answer: string) {
    super(`Stripe refused to show an account: ${status} ${answer}`);
  }
}
