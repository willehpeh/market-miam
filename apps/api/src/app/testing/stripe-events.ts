import { INestApplication } from '@nestjs/common';
import request, { Test } from 'supertest';
import { Clock } from '@market-miam/common';
import { StripeSigning } from './stripe-signing';
import { ThinEvent } from './thin-event';

export const STRIPE_ACCOUNTS_SIGNING_SECRET = 'whsec_test_accounts';
export const STRIPE_PAYMENTS_SIGNING_SECRET = 'whsec_test_payments';
export const PAYMENTS_EVENT_DESTINATION = 'ed_test_payments';

export class StripeEvents {
  constructor(
    private readonly app: INestApplication,
    private readonly signedWith?: string,
  ) {}

  accountUpdated(noticeId: string, accountId: string): Test {
    return this.deliver(
      '/webhooks/stripe/accounts',
      STRIPE_ACCOUNTS_SIGNING_SECRET,
      ThinEvent.accountChanged(noticeId, 'v2.core.account.updated', accountId, this.now()),
    );
  }

  accountPersonUpdated(noticeId: string, personId: string, accountId: string): Test {
    return this.deliver(
      '/webhooks/stripe/accounts',
      STRIPE_ACCOUNTS_SIGNING_SECRET,
      ThinEvent.accountPersonChanged(noticeId, personId, accountId, this.now()),
    );
  }

  checkoutCompleted(eventId: string, checkoutId: string, accountId: string, changes: object = {}): Test {
    return this.deliver(
      '/webhooks/stripe/payments',
      STRIPE_PAYMENTS_SIGNING_SECRET,
      ThinEvent.checkoutCompleted(eventId, checkoutId, accountId, this.now()).with(changes),
    );
  }

  paymentSucceeded(eventId: string, paymentId: string, accountId: string): Test {
    return this.deliver(
      '/webhooks/stripe/payments',
      STRIPE_PAYMENTS_SIGNING_SECRET,
      ThinEvent.paymentSucceeded(eventId, paymentId, accountId, this.now()),
    );
  }

  paymentCanceled(eventId: string, paymentId: string, accountId: string): Test {
    return this.deliver(
      '/webhooks/stripe/payments',
      STRIPE_PAYMENTS_SIGNING_SECRET,
      ThinEvent.paymentCanceled(eventId, paymentId, accountId, this.now()),
    );
  }

  refundChanged(eventId: string, type: string, refundId: string, accountId: string): Test {
    return this.deliver(
      '/webhooks/stripe/payments',
      STRIPE_PAYMENTS_SIGNING_SECRET,
      ThinEvent.refundChanged(eventId, type, refundId, accountId, this.now()),
    );
  }

  disputeChanged(eventId: string, type: string, disputeId: string, accountId: string): Test {
    return this.deliver(
      '/webhooks/stripe/payments',
      STRIPE_PAYMENTS_SIGNING_SECRET,
      ThinEvent.disputeChanged(eventId, type, disputeId, accountId, this.now()),
    );
  }

  private deliver(path: string, destinationSecret: string, event: ThinEvent): Test {
    const body = event.body();
    return request(this.app.getHttpServer())
      .post(path)
      .set('Content-Type', 'application/json')
      .set('Stripe-Signature', new StripeSigning(this.signedWith ?? destinationSecret, this.now()).header(body))
      .send(body);
  }

  private now(): string {
    return this.app.get(Clock).now().value();
  }
}
