import { afterEach, beforeEach } from 'vitest';
import { paymentAccountsContract } from '@market-miam/testing';
import { AccountCreation, PaymentAccount, PaymentAccounts } from '@market-miam/ordering';
import { FakeStripe } from '../../testing/fake-stripe';

class StripePaymentAccounts implements PaymentAccounts {
  constructor(
    private readonly baseUrl: string,
    private readonly secretKey: string,
  ) {}

  async createFor(): Promise<AccountCreation> {
    return 'refused';
  }

  async find(): Promise<PaymentAccount | undefined> {
    return undefined;
  }
}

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
  accounts: new StripePaymentAccounts(baseUrl, 'sk_test_fake'),
  newAccountToken: async () => {
    const response = await fetch(new URL('v2/core/account_tokens', baseUrl), { method: 'POST' });
    return ((await response.json()) as { id: string }).id;
  },
  accountsMadeFor: async (registrationId) => stripe.accountsMadeFor(registrationId),
}));
