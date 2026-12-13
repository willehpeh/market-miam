import { Url } from '@market-miam/common';
import { randomUUID } from 'node:crypto';
import { afterAll } from 'vitest';
import { paymentAccountsContract } from '@market-miam/testing';
import { PaymentAccountsUnreachableError } from '@market-miam/ordering';
import { SecretKey } from './secret-key';
import { StripeApi } from './stripe-api';
import { StripePaymentAccounts } from './stripe-payment-accounts';

// The PaymentAccounts contract against Stripe's sandbox, proving what FakeStripe assumes. Run
// nightly and by hand with `npx nx run api:test:sandbox`, given a sandbox key in
// STRIPE_SANDBOX_KEY. Every account the contract makes is closed once it has run (ADR 0069). An
// onboarded account can't be made by the API, so the contract reads the one onboarded by hand for
// the Payments contract (STRIPE_SANDBOX_PAYMENTS_ACCOUNT).

const key = process.env['STRIPE_SANDBOX_KEY'];
const onboarded = process.env['STRIPE_SANDBOX_PAYMENTS_ACCOUNT'];

if (!key || !onboarded) {
  throw new Error('Set STRIPE_SANDBOX_KEY to a sandbox secret or restricted key and STRIPE_SANDBOX_PAYMENTS_ACCOUNT to the onboarded account.');
}
if (!/^(sk|rk)_test_/.test(key)) {
  throw new Error('The sandbox contract creates and closes accounts: give it a sandbox key, never a live one.');
}

type ListedAccount = { id: string; metadata: Record<string, string> | null };
type AccountPage = { data: ListedAccount[]; next_page_url: string | null };
type AccountDefaults = { defaults: { profile: { business_url: string | null } | null } | null };

const stripe = new StripeApi(new Url('https://api.stripe.com/'), new SecretKey(key), () => new PaymentAccountsUnreachableError(), 30_000);

async function openAccounts(): Promise<ListedAccount[]> {
  const accounts: ListedAccount[] = [];
  let page: string | null = 'v2/core/accounts?limit=20';
  while (page) {
    const { data, next_page_url }: AccountPage = await (await stripe.get(page)).json();
    accounts.push(...data);
    page = next_page_url;
  }
  return accounts;
}

function madeByTheContract({ metadata }: ListedAccount): boolean {
  return metadata?.['vendorId'] === 'vendor-1' && !!metadata['registrationId']?.startsWith('registration-');
}

afterAll(async () => {
  for (const account of (await openAccounts()).filter(madeByTheContract)) {
    const closed = await stripe.post(`v2/core/accounts/${account.id}/close`, {
      body: { applied_configurations: ['merchant'] },
      idempotencyKey: randomUUID(),
    });
    if (!closed.ok) {
      throw new Error(`Stripe would not close ${account.id}: ${closed.status} ${await closed.text()}`);
    }
  }
});

paymentAccountsContract("StripePaymentAccounts on Stripe's sandbox", () => ({
  accounts: new StripePaymentAccounts(stripe),
  newAccountToken: async () => {
    const response = await stripe.post('v2/core/account_tokens', {
      body: {
        identity: { entity_type: 'company', business_details: { registered_name: 'Chez Marie SARL' } },
        contact_email: 'marie@example.com',
      },
      idempotencyKey: randomUUID(),
    });
    if (!response.ok) {
      throw new Error(`Stripe would not make an account token: ${response.status} ${await response.text()}`);
    }
    return ((await response.json()) as { id: string }).id;
  },
  accountsMadeFor: async (registrationId) =>
    (await openAccounts()).filter(({ metadata }) => metadata?.['registrationId'] === registrationId).map(({ id }) => id),
  businessUrlOf: async (accountId) => {
    const { defaults }: AccountDefaults = await (await stripe.get(`v2/core/accounts/${accountId}?include=defaults`)).json();
    return defaults?.profile?.business_url ?? undefined;
  },
  anOnboardedAccount: async () => ({ vendorId: 'payments-contract', registrationId: 'payments-contract', accountId: onboarded }),
}));
