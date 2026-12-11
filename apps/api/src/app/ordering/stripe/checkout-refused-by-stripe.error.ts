export class CheckoutRefusedByStripeError extends Error {
  override readonly name = 'CheckoutRefusedByStripeError';

  constructor(status: number, answer: string) {
    super(`Stripe refused to make a page, which only a bug in Market Miam causes: ${status} ${answer}`);
  }
}
