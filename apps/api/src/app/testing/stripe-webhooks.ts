import { STRIPE_ACCOUNTS_SIGNING_SECRET, STRIPE_PAYMENTS_SIGNING_SECRET, thinAccountEvent, thinCheckoutCompletedEvent } from './stripe-events';
import { StripeSigning } from './stripe-signing';

export class StripeWebhooks {
  private sent = 0;

  constructor(private readonly appUrl: string) {}

  async accountChanged(type: string, accountId: string): Promise<void> {
    const event = thinAccountEvent(`evt_fake_${++this.sent}`, type, accountId, new Date().toISOString());
    await this.deliver('webhooks/stripe/accounts', STRIPE_ACCOUNTS_SIGNING_SECRET, event);
  }

  async checkoutCompleted(checkoutId: string, accountId: string): Promise<void> {
    const event = thinCheckoutCompletedEvent(`evt_fake_${++this.sent}`, checkoutId, accountId, new Date().toISOString());
    await this.deliver('webhooks/stripe/payments', STRIPE_PAYMENTS_SIGNING_SECRET, event);
  }

  private async deliver(path: string, secret: string, event: object): Promise<void> {
    const body = JSON.stringify(event);
    await fetch(new URL(path, this.appUrl), {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'stripe-signature': new StripeSigning(secret, new Date().toISOString()).header(body) },
      body,
    }).catch(() => undefined);
  }
}
