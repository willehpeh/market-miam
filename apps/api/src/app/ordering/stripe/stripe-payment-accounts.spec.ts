import { Url } from '@market-miam/common';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  AccountToken,
  CardPaymentsEnabled,
  DetailsAwaited,
  InformationDue,
  PaymentAccount,
  PaymentAccountId,
  PaymentAccountsUnreachableError,
  RegistrationId,
} from '@market-miam/ordering';
import { VendorId } from '@market-miam/shared-kernel';
import { FakeStripe } from '../../testing/fake-stripe';
import { SecretKey } from './secret-key';
import { StripeApi } from './stripe-api';
import { StripePaymentAccounts } from './stripe-payment-accounts';
import { AccountClosedAtStripeError } from './account-closed-at-stripe.error';
import { AccountReadRefusedByStripeError } from './account-read-refused-by-stripe.error';
import { DashboardLinkRefusedByStripeError } from './dashboard-link-refused-by-stripe.error';
import { KeyRefusedByStripeError } from './key-refused-by-stripe.error';
import { OnboardingLinkRefusedByStripeError } from './onboarding-link-refused-by-stripe.error';

const STOREFRONT_HOME = new Url('https://chez-sonde.marketmiam.test/');

describe('StripePaymentAccounts on FakeStripe', () => {
  let stripe: FakeStripe;
  let baseUrl: string;
  let accounts: StripePaymentAccounts;

  beforeEach(async () => {
    stripe = new FakeStripe();
    baseUrl = await stripe.start();
    accounts = new StripePaymentAccounts(new StripeApi(new Url(baseUrl), new SecretKey('sk_test_fake'), () => new PaymentAccountsUnreachableError()));
  });

  afterEach(async () => {
    await stripe.stop();
  });

  it('describes the business to Stripe as a caterer selling prepared dishes', async () => {
    await accounts.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId('registration-1'), accountToken: new AccountToken(stripe.newAccountToken()), businessUrl: STOREFRONT_HOME });
    const [accountId] = stripe.accountsMadeFor('registration-1');

    expect(stripe.businessOf(accountId)).toEqual({ productDescription: expect.stringMatching(/\S/), mcc: '5811' });
  });

  it('creates an account on a general release of Stripe\'s API, so the end of a preview version changes nothing', async () => {
    stripe.endThePreview();

    const creation = await accounts.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId('registration-1'), accountToken: new AccountToken(stripe.newAccountToken()), businessUrl: STOREFRONT_HOME });

    expect(creation).toBe('created');
    expect(stripe.accountsMadeFor('registration-1')).toHaveLength(1);
  });

  it('throws when Stripe refuses a dashboard link, which only a bug could cause', async () => {
    await accounts.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId('registration-1'), accountToken: new AccountToken(stripe.newAccountToken()), businessUrl: STOREFRONT_HOME });
    const [accountId] = stripe.accountsMadeFor('registration-1');

    await expect(accounts.dashboardLinkFor(new PaymentAccountId(accountId))).rejects.toThrow(DashboardLinkRefusedByStripeError);
  });

  it('throws what Stripe answered when it refuses to show an account', async () => {
    stripe.answerEveryCallWith(404);

    await expect(accounts.read(new PaymentAccountId('acct_unknown'))).rejects.toThrow(AccountReadRefusedByStripeError);
  });

  it('refuses to read an account that is closed at Stripe, saying so', async () => {
    await accounts.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId('registration-1'), accountToken: new AccountToken(stripe.newAccountToken()), businessUrl: STOREFRONT_HOME });
    const [accountId] = stripe.accountsMadeFor('registration-1');
    stripe.closeAccount(accountId);

    await expect(accounts.read(new PaymentAccountId(accountId))).rejects.toThrow(AccountClosedAtStripeError);
  });

  it("having no access to a vendor's account is not taken for a refusal of the platform key", async () => {
    await expect(accounts.read(new PaymentAccountId('acct_without_access'))).rejects.toThrow(AccountReadRefusedByStripeError);
  });

  it('throws when Stripe refuses an onboarding link, which only a bug could cause', async () => {
    stripe.answerEveryCallWith(400);

    await expect(
      accounts.onboardingLinkFor(new PaymentAccountId('acct_fake_1'), { returnAddress: STOREFRONT_HOME, refreshAddress: STOREFRONT_HOME }),
    ).rejects.toThrow(OnboardingLinkRefusedByStripeError);
  });

  it('reads the date by which Stripe needs more information from the vendor', async () => {
    await accounts.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId('registration-1'), accountToken: new AccountToken(stripe.newAccountToken()), businessUrl: STOREFRONT_HOME });
    const [accountId] = stripe.accountsMadeFor('registration-1');
    stripe.completeOnboarding(accountId);
    stripe.askForInformationBy(accountId, '2026-12-23T00:00:00.000Z');

    expect(await accounts.read(new PaymentAccountId(accountId))).toStrictEqual(
      new PaymentAccount(
        new VendorId('vendor-1'),
        new RegistrationId('registration-1'),
        new PaymentAccountId(accountId),
        new CardPaymentsEnabled(),
        new InformationDue('2026-12-23T00:00:00.000Z'),
        new DetailsAwaited(),
      ),
    );
  });

  it.each([500, 503, 429])('leaves a registration unanswered when Stripe answers %i, for it to be tried again', async (status) => {
    stripe.answerEveryCallWith(status);

    await expect(accounts.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId('registration-1'), accountToken: new AccountToken(stripe.newAccountToken()), businessUrl: STOREFRONT_HOME }))
      .rejects.toThrow(PaymentAccountsUnreachableError);
  });

  it.each([500, 503, 429])('leaves an account unread when Stripe answers %i, for it to be read again', async (status) => {
    stripe.answerEveryCallWith(status);

    await expect(accounts.read(new PaymentAccountId('acct_fake_1'))).rejects.toThrow(PaymentAccountsUnreachableError);
  });

  it('leaves a registration unanswered when Stripe cannot be reached at all', async () => {
    const nowhere = new StripePaymentAccounts(new StripeApi(new Url('http://127.0.0.1:9/'), new SecretKey('sk_test_fake'), () => new PaymentAccountsUnreachableError()));

    await expect(nowhere.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId('registration-1'), accountToken: new AccountToken(stripe.newAccountToken()), businessUrl: STOREFRONT_HOME }))
      .rejects.toThrow(PaymentAccountsUnreachableError);
  });

  it('leaves a registration unanswered when Stripe answers too late', async () => {
    const impatient = new StripePaymentAccounts(new StripeApi(new Url(baseUrl), new SecretKey('sk_test_fake'), () => new PaymentAccountsUnreachableError(), 50));
    stripe.answerAfter(500);

    await expect(impatient.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId('registration-1'), accountToken: new AccountToken(stripe.newAccountToken()), businessUrl: STOREFRONT_HOME }))
      .rejects.toThrow(PaymentAccountsUnreachableError);
  });

  it.each([401, 403])("a refusal of the platform key, a %i, is not taken for a refusal of the vendor's registration", async (status) => {
    stripe.answerEveryCallWith(status);

    await expect(accounts.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId('registration-1'), accountToken: new AccountToken(stripe.newAccountToken()), businessUrl: STOREFRONT_HOME }))
      .rejects.toThrow(KeyRefusedByStripeError);
  });

  it("the platform key lacking a permission is not taken for a refusal of the vendor's registration", async () => {
    stripe.takePermissionFromKey();

    await expect(accounts.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId('registration-1'), accountToken: new AccountToken(stripe.newAccountToken()), businessUrl: STOREFRONT_HOME }))
      .rejects.toThrow(KeyRefusedByStripeError);
  });

  describe('once the registration\'s token has expired, its hour over', () => {
    it('answers created for a registration resent after its account was made', async () => {
      const registration = { vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId('registration-1'), accountToken: new AccountToken(stripe.newAccountToken()), businessUrl: STOREFRONT_HOME };
      await accounts.createFor(registration);
      stripe.expireTokens();

      expect(await accounts.createFor(registration)).toBe('created');
    });

    it('answers created however many accounts were made since, page after page', async () => {
      const registration = { vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId('registration-1'), accountToken: new AccountToken(stripe.newAccountToken()), businessUrl: STOREFRONT_HOME };
      await accounts.createFor(registration);
      for (let other = 2; other <= 25; other++) {
        await accounts.createFor({ vendorId: new VendorId(`vendor-${other}`), registrationId: new RegistrationId(`registration-${other}`), accountToken: new AccountToken(stripe.newAccountToken()), businessUrl: STOREFRONT_HOME });
      }
      stripe.expireTokens();

      expect(await accounts.createFor(registration)).toBe('created');
    });

    it('refuses a registration that made no account', async () => {
      stripe.expireTokens();

      expect(await accounts.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId('registration-1'), accountToken: new AccountToken(stripe.newAccountToken()), businessUrl: STOREFRONT_HOME })).toBe('refused');
    });
  });
});
