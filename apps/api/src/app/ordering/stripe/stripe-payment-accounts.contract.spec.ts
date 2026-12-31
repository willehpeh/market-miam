import { VendorId } from '@market-miam/shared-kernel';
import { randomUUID } from 'node:crypto';
import { Url } from '@market-miam/common';
import { afterEach, beforeEach } from 'vitest';
import { paymentAccountsContract } from '@market-miam/testing';
import { AccountToken, PaymentAccountsUnreachableError, RegistrationId } from '@market-miam/ordering';
import { FakeStripe } from '../../testing/fake-stripe';
import { StripeNotices } from '../../testing/stripe-notices';
import { stripeAccountNoticesContract } from '../../testing/stripe-account-notices.contract';
import { SecretKey } from './secret-key';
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

const fakeStripe = () => new StripeApi(new Url(baseUrl), new SecretKey('sk_test_fake'), () => new PaymentAccountsUnreachableError());

paymentAccountsContract('StripePaymentAccounts on FakeStripe', () => {
  const accounts = new StripePaymentAccounts(new StripeApi(new Url(baseUrl), new SecretKey('sk_test_fake'), () => new PaymentAccountsUnreachableError()));
  return {
    accounts,
    newAccountToken: async () => stripe.newAccountToken(),
    accountsMadeFor: async (registrationId) => stripe.accountsMadeFor(registrationId),
    businessUrlOf: async (accountId) => stripe.businessUrlOf(accountId),
    anOnboardedAccount: async () => {
      const registrationId = `registration-${randomUUID()}`;
      await accounts.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId(registrationId), accountToken: new AccountToken(stripe.newAccountToken()), businessUrl: new Url('https://chez-sonde.marketmiam.test/') });
      const [accountId] = stripe.accountsMadeFor(registrationId);
      stripe.completeOnboarding(accountId);
      return { vendorId: 'vendor-1', registrationId, accountId };
    },
  };
});

stripeAccountNoticesContract('StripePaymentAccounts on FakeStripe', () => ({
  accounts: new StripePaymentAccounts(fakeStripe()),
  newAccountToken: async () => stripe.newAccountToken(),
  accountsMadeFor: async (registrationId) => stripe.accountsMadeFor(registrationId),
  notices: new StripeNotices(fakeStripe(), 0),
}));
