import { afterEach, beforeEach } from 'vitest';
import { Url } from '@market-miam/common';
import { paymentsContract } from '@market-miam/testing';
import { PaymentAccountId, PaymentsUnreachableError } from '@market-miam/ordering';
import { FakeStripe } from '../../testing/fake-stripe';
import { StripeCustomer } from '../../testing/stripe-customer';
import { StripeApi } from './stripe-api';
import { StripePayments } from './stripe-payments';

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
  payments: new StripePayments(
    new StripeApi(baseUrl, 'sk_test_fake', () => new PaymentsUnreachableError()),
    new Url('https://acme.marketmiam.test/'),
  ),
  accountId: new PaymentAccountId(ACCOUNT),
  customer: (email) => new StripeCustomer(baseUrl, 'sk_test_fake', ACCOUNT, email),
}));
