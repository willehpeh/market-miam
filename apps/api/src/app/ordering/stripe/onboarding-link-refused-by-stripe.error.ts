export class OnboardingLinkRefusedByStripeError extends Error {
  override readonly name = 'OnboardingLinkRefusedByStripeError';

  constructor(status: number, answer: string) {
    super(`Stripe refused to make an onboarding link, which only a bug in Market Miam causes: ${status} ${answer}`);
  }
}
