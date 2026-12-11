import { afterEach, beforeEach } from 'vitest';
import { Url } from '@market-miam/common';
import { paymentsContract } from '@market-miam/testing';
import { CheckoutId, CompletedCheckout, PaymentAccountId, Payments } from '@market-miam/ordering';
import { FakeStripe } from '../../testing/fake-stripe';
import { StripeCustomer } from '../../testing/stripe-customer';

class StripePayments implements Payments {
  constructor(private readonly baseUrl: string) {}

  async startCheckout(): Promise<Url> {
    return new Url(`${this.baseUrl}g/pay/cs_none`);
  }

  async completedCheckout(_: PaymentAccountId, checkoutId: CheckoutId): Promise<CompletedCheckout> {
    return { checkoutId } as unknown as CompletedCheckout;
  }
}

const ACCOUNT = 'acct_fake_1';

let stripe: FakeStripe;
let baseUrl: string;

beforeEach(async () => {
  stripe = new FakeStripe();
  baseUrl = await stripe.start();
});

afterEach(async () => {
  await stripe.stop();
});

paymentsContract('StripePayments on FakeStripe', () => ({
  payments: new StripePayments(baseUrl),
  accountId: new PaymentAccountId(ACCOUNT),
  customer: (email) => new StripeCustomer(baseUrl, 'sk_test_fake', ACCOUNT, email),
}));
