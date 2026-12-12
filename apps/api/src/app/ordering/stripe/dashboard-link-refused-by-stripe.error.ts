export class DashboardLinkRefusedByStripeError extends Error {
  override readonly name = 'DashboardLinkRefusedByStripeError';

  constructor(status: number, answer: string) {
    super(`Stripe refused to make a dashboard link, which only a bug in Market Miam causes: ${status} ${answer}`);
  }
}
