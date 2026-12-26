export class KeyRefusedByStripeError extends Error {
  constructor(status: number) {
    super(`Stripe refused platform key: ${status}`);
    this.name = 'KeyRefusedByStripeError';
  }
}
