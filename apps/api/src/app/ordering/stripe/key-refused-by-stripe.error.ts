export class KeyRefusedByStripeError extends Error {
  override readonly name = 'KeyRefusedByStripeError';

  constructor(status: number) {
    super(`Stripe refused platform key: ${status}`);
  }
}
