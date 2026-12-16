import { Url } from '@market-miam/common';
import { afterEach, beforeEach } from 'vitest';
import { paymentsContract } from '@market-miam/testing';
import { DisputeId, PaymentAccountId, PaymentsUnreachableError, RefundId } from '@market-miam/ordering';
import { FakeStripe } from '../../testing/fake-stripe';
import { StripeNotices } from '../../testing/stripe-notices';
import { StripeCustomer } from '../../testing/stripe-customer';
import { SecretKey } from './secret-key';
import { StripeApi } from './stripe-api';
import { stripePaymentNoticesContract } from '../../testing/stripe-payment-notices.contract';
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

const fakeStripe = () => new StripeApi(new Url(baseUrl), new SecretKey('sk_test_fake'), () => new PaymentsUnreachableError());

paymentsContract('StripePayments on FakeStripe', () => ({
  payments: new StripePayments(new StripeApi(new Url(baseUrl), new SecretKey('sk_test_fake'), () => new PaymentsUnreachableError())),
  accountId: new PaymentAccountId(ACCOUNT),
  customer: (email) => new StripeCustomer(baseUrl, 'sk_test_fake', ACCOUNT, email),
  refundOf: async (paymentId) => new RefundId(stripe.refundOf(paymentId.value())),
  disputeOf: async (paymentId) => new DisputeId(stripe.disputeOf(paymentId.value())),
}));

stripePaymentNoticesContract('StripePayments on FakeStripe', () => ({
  payments: new StripePayments(fakeStripe()),
  accountId: new PaymentAccountId(ACCOUNT),
  customer: (email) => new StripeCustomer(baseUrl, 'sk_test_fake', ACCOUNT, email),
  refundOf: async (paymentId) => new RefundId(stripe.refundOf(paymentId.value())),
  notices: new StripeNotices(fakeStripe(), 0, ACCOUNT),
}));
