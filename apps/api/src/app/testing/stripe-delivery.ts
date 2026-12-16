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

  async platformNotice(type: string, relatedObject: object): Promise<void> {
    await this.deliver('webhooks/stripe/accounts', STRIPE_ACCOUNTS_SIGNING_SECRET, ThinEvent.onPlatform(this.nextId(), type, this.now(), relatedObject));
  }

  async accountNotice(type: string, accountId: string, relatedObject: object): Promise<void> {
    await this.deliver('webhooks/stripe/payments', STRIPE_PAYMENTS_SIGNING_SECRET, ThinEvent.onAccount(this.nextId(), type, accountId, this.now(), relatedObject));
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
