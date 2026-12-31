import { VendorId } from '@market-miam/shared-kernel';
import { Url } from '@market-miam/common';
import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { paymentAccountsContract } from '@market-miam/testing';
import { AccountToken, PaymentAccountId, PaymentAccountsUnreachableError, RegistrationId } from '@market-miam/ordering';
import { AccountClosedAtStripeError } from './account-closed-at-stripe.error';
import { SecretKey } from './secret-key';
import { StripeApi } from './stripe-api';
import { StripePaymentAccounts } from './stripe-payment-accounts';
import { StripeNotices } from '../../testing/stripe-notices';
import { stripeAccountNoticesContract } from '../../testing/stripe-account-notices.contract';

const key = process.env['STRIPE_SANDBOX_KEY'];
const onboarded = process.env['STRIPE_SANDBOX_PAYMENTS_ACCOUNT'];

if (!key || !onboarded) {
  throw new Error('Set STRIPE_SANDBOX_KEY to a sandbox secret or restricted key and STRIPE_SANDBOX_PAYMENTS_ACCOUNT to the account onboarded by hand, which the API cannot onboard.');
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

async function newAccountToken(): Promise<string> {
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
}

async function accountsMadeFor(registrationId: string): Promise<string[]> {
  return (await openAccounts()).filter(({ metadata }) => metadata?.['registrationId'] === registrationId).map(({ id }) => id);
}

paymentAccountsContract("StripePaymentAccounts on Stripe's sandbox", () => ({
  accounts: new StripePaymentAccounts(stripe),
  newAccountToken,
  accountsMadeFor,
  businessUrlOf: async (accountId) => {
    const { defaults }: AccountDefaults = await (await stripe.get(`v2/core/accounts/${accountId}?include=defaults`)).json();
    return defaults?.profile?.business_url ?? undefined;
  },
  anOnboardedAccount: async () => ({ vendorId: 'payments-contract', registrationId: 'payments-contract', accountId: onboarded }),
}));

stripeAccountNoticesContract("StripePaymentAccounts on Stripe's sandbox", () => ({
  accounts: new StripePaymentAccounts(stripe),
  newAccountToken,
  accountsMadeFor,
  notices: new StripeNotices(stripe, 30_000),
}));

describe("StripePaymentAccounts on Stripe's sandbox, what the port can't show", () => {
  it('refuses to read an account that is closed at Stripe, saying so', async () => {
    const accounts = new StripePaymentAccounts(stripe);
    const registrationId = `registration-${randomUUID()}`;
    await accounts.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId(registrationId), accountToken: new AccountToken(await newAccountToken()), businessUrl: new Url('https://chez-sonde.marketmiam.fr/') });
    const [accountId] = await accountsMadeFor(registrationId);
    await stripe.post(`v2/core/accounts/${accountId}/close`, { body: { applied_configurations: ['merchant'] }, idempotencyKey: randomUUID() });

    await expect(accounts.read(new PaymentAccountId(accountId))).rejects.toThrow(AccountClosedAtStripeError);
  });
});
