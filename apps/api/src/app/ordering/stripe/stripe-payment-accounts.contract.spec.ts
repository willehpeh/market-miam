import { afterEach, beforeEach } from 'vitest';
import { paymentAccountsContract } from '@market-miam/testing';
import { PaymentAccountsUnreachableError } from '@market-miam/ordering';
import { FakeStripe } from '../../testing/fake-stripe';
import { StripeApi } from './stripe-api';
import { StripePaymentAccounts } from './stripe-payment-accounts';

let stripe: FakeStripe;
let baseUrl: string;

beforeEach(async () => {
  stripe = new FakeStripe();
  baseUrl = await stripe.start();
});

afterEach(async () => {
  await stripe.stop();
});

paymentAccountsContract('StripePaymentAccounts on FakeStripe', () => ({
  accounts: new StripePaymentAccounts(new StripeApi(baseUrl, 'sk_test_fake', () => new PaymentAccountsUnreachableError())),
  newAccountToken: async () => {
    const response = await fetch(new URL('v2/core/account_tokens', baseUrl), { method: 'POST' });
    return ((await response.json()) as { id: string }).id;
  },
  accountsMadeFor: async (registrationId) => stripe.accountsMadeFor(registrationId),
}));
