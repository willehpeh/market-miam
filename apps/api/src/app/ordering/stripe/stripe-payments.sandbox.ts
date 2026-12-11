import { randomUUID } from 'node:crypto';
import { afterAll } from 'vitest';
import { Url } from '@market-miam/common';
import { paymentsContract } from '@market-miam/testing';
import { PaymentAccountId, PaymentsUnreachableError } from '@market-miam/ordering';
import { StripeCustomer } from '../../testing/stripe-customer';
import { StripeApi } from './stripe-api';
import { StripePayments } from './stripe-payments';

// The Payments contract against Stripe's sandbox, on an Express account onboarded by hand and
// kept open for it (STRIPE_SANDBOX_PAYMENTS_ACCOUNT). Each page's card is held through the confirm
// endpoint Stripe's CLI uses, and every hold left on the account is released once it has run.

const key = process.env['STRIPE_SANDBOX_KEY'];
const account = process.env['STRIPE_SANDBOX_PAYMENTS_ACCOUNT'];

if (!key || !account) {
  throw new Error('Set STRIPE_SANDBOX_KEY to a sandbox key and STRIPE_SANDBOX_PAYMENTS_ACCOUNT to the onboarded account.');
}
if (!/^(sk|rk)_test_/.test(key)) {
  throw new Error('The sandbox contract takes payments: give it a sandbox key, never a live one.');
}

const STRIPE = 'https://api.stripe.com/';
const stripe = new StripeApi(STRIPE, key, () => new PaymentsUnreachableError(), 30_000);

afterAll(async () => {
  const response = await stripe.get('v1/payment_intents?limit=100', account);
  const { data } = (await response.json()) as { data: { id: string; status: string }[] };
  for (const { id } of data.filter(({ status }) => status === 'requires_capture')) {
    const cancelled = await stripe.postForm(`v1/payment_intents/${id}/cancel`, { form: {}, idempotencyKey: randomUUID(), account });
    if (!cancelled.ok) {
      throw new Error(`Stripe would not release ${id}: ${cancelled.status} ${await cancelled.text()}`);
    }
  }
});

paymentsContract("StripePayments on Stripe's sandbox", () => ({
  payments: new StripePayments(stripe, new Url('https://example.com/held')),
  accountId: new PaymentAccountId(account),
  customer: (email) => new StripeCustomer(STRIPE, key, account, email),
}));
