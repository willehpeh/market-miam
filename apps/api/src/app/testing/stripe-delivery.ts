import { Clock } from '@market-miam/common';
import { STRIPE_ACCOUNTS_SIGNING_SECRET, STRIPE_PAYMENTS_SIGNING_SECRET } from './stripe-events';
import { StripeSigning } from './stripe-signing';
import { ThinEvent } from './thin-event';

export class StripeDelivery {
  private sent = 0;

  constructor(
    private readonly appUrl: string,
    private readonly clock: Clock,
  ) {}

  async accountChanged(type: string, accountId: string): Promise<void> {
    await this.deliver('webhooks/stripe/accounts', STRIPE_ACCOUNTS_SIGNING_SECRET, ThinEvent.accountChanged(this.nextId(), type, accountId, this.now()));
  }

  async checkoutCompleted(checkoutId: string, accountId: string): Promise<void> {
    await this.deliver('webhooks/stripe/payments', STRIPE_PAYMENTS_SIGNING_SECRET, ThinEvent.checkoutCompleted(this.nextId(), checkoutId, accountId, this.now()));
  }

  async paymentSucceeded(paymentId: string, accountId: string): Promise<void> {
    await this.deliver('webhooks/stripe/payments', STRIPE_PAYMENTS_SIGNING_SECRET, ThinEvent.paymentSucceeded(this.nextId(), paymentId, accountId, this.now()));
  }

  async paymentCanceled(paymentId: string, accountId: string): Promise<void> {
    await this.deliver('webhooks/stripe/payments', STRIPE_PAYMENTS_SIGNING_SECRET, ThinEvent.paymentCanceled(this.nextId(), paymentId, accountId, this.now()));
  }

  async refundChanged(type: string, refundId: string, accountId: string): Promise<void> {
    await this.deliver('webhooks/stripe/payments', STRIPE_PAYMENTS_SIGNING_SECRET, ThinEvent.refundChanged(this.nextId(), type, refundId, accountId, this.now()));
  }

  private async deliver(path: string, secret: string, event: ThinEvent): Promise<void> {
    const body = event.body();
    await fetch(new URL(path, this.appUrl), {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'stripe-signature': new StripeSigning(secret, this.now()).header(body) },
      body,
    }).catch(() => undefined);
  }

  private nextId(): string {
    return `evt_fake_${++this.sent}`;
  }

  private now(): string {
    return this.clock.now().value();
  }
}
