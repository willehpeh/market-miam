import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  AccountToken,
  CardPaymentsDisabled,
  CardPaymentsEnabled,
  DetailsAwaited,
  DetailsProvided,
  NoSuchPaymentAccount,
  NothingDue,
  PaymentAccount,
  PaymentAccountId,
  PaymentAccounts,
  RegistrationId,
} from '@market-miam/ordering';
import { Url } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';

const STOREFRONT_HOME = new Url('https://chez-sonde.marketmiam.fr/');

export type PaymentAccountsUnderTest = {
  accounts: PaymentAccounts;
  newAccountToken(): Promise<string>;
  accountsMadeFor(registrationId: string): Promise<string[]>;
  businessUrlOf(accountId: string): Promise<string | undefined>;
  anOnboardedAccount(): Promise<OnboardedAccount>;
};

export type OnboardedAccount = { vendorId: string; registrationId: string; accountId: string };

export function paymentAccountsContract(name: string, create: () => PaymentAccountsUnderTest | Promise<PaymentAccountsUnderTest>): void {
  describe(`PaymentAccounts contract: ${name}`, () => {
    it('creates one account for a new registration', async () => {
      const { accounts, newAccountToken, accountsMadeFor } = await create();
      const registrationId = `registration-${randomUUID()}`;

      const creation = await accounts.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId(registrationId), accountToken: new AccountToken(await newAccountToken()), businessUrl: STOREFRONT_HOME });

      expect(creation).toBe('created');
      expect(await accountsMadeFor(registrationId)).toHaveLength(1);
    });

    it('answers created for a registration sent again, and still makes one account', async () => {
      const { accounts, newAccountToken, accountsMadeFor } = await create();
      const registration = { vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId(`registration-${randomUUID()}`), accountToken: new AccountToken(await newAccountToken()), businessUrl: STOREFRONT_HOME };
      await accounts.createFor(registration);

      const creation = await accounts.createFor(registration);

      expect(creation).toBe('created');
      expect(await accountsMadeFor(registration.registrationId.value())).toHaveLength(1);
    });

    it("refuses a token that already made another registration's account", async () => {
      const { accounts, newAccountToken } = await create();
      const accountToken = new AccountToken(await newAccountToken());
      await accounts.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId(`registration-${randomUUID()}`), accountToken, businessUrl: STOREFRONT_HOME });

      const creation = await accounts.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId(`registration-${randomUUID()}`), accountToken, businessUrl: STOREFRONT_HOME });

      expect(creation).toBe('refused');
    });

    it('creates an account at the business URL it is given', async () => {
      const { accounts, newAccountToken, accountsMadeFor, businessUrlOf } = await create();
      const registrationId = `registration-${randomUUID()}`;

      await accounts.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId(registrationId), accountToken: new AccountToken(await newAccountToken()), businessUrl: STOREFRONT_HOME });

      const [accountId] = await accountsMadeFor(registrationId);
      expect(await businessUrlOf(accountId)).toBe(STOREFRONT_HOME.value());
    });

    it('makes a link to the onboarding of an account it made, on the payment provider’s site', async () => {
      const { accounts, newAccountToken, accountsMadeFor } = await create();
      const registrationId = `registration-${randomUUID()}`;
      await accounts.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId(registrationId), accountToken: new AccountToken(await newAccountToken()), businessUrl: STOREFRONT_HOME });
      const [accountId] = await accountsMadeFor(registrationId);

      const link = accounts.onboardingLinkFor(new PaymentAccountId(accountId), {
        returnAddress: new Url('https://vendor.marketmiam.test/dashboard'),
        refreshAddress: new Url('https://vendor.marketmiam.test/dashboard/stripe/suite'),
      });

      await expect(link).resolves.toSatisfy((url: Url) => url.value().startsWith('http'));
    });

    it('makes a link to the dashboard of an onboarded account, on the payment provider’s site', async () => {
      const { accounts, anOnboardedAccount } = await create();
      const { accountId } = await anOnboardedAccount();

      const link = accounts.dashboardLinkFor(new PaymentAccountId(accountId));

      await expect(link).resolves.toSatisfy((url: Url) => url.value().startsWith('http'));
    });

    it('reads a new account, for its vendor and registration, its card payments inactive, awaiting the vendor', async () => {
      const { accounts, newAccountToken, accountsMadeFor } = await create();
      const registrationId = `registration-${randomUUID()}`;
      await accounts.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId(registrationId), accountToken: new AccountToken(await newAccountToken()), businessUrl: STOREFRONT_HOME });
      const [accountId] = await accountsMadeFor(registrationId);

      const account = await accounts.read(new PaymentAccountId(accountId));

      expect(account).toStrictEqual(
        new PaymentAccount(new VendorId('vendor-1'), new RegistrationId(registrationId), new PaymentAccountId(accountId), new CardPaymentsDisabled(), new NothingDue(), new DetailsAwaited()),
      );
    });
    it('reads an ID that is no account\'s as no such payment account', async () => {
      const { accounts } = await create();

      expect(await accounts.read(new PaymentAccountId('person_test_1'))).toStrictEqual(new NoSuchPaymentAccount());
    });
    it('reads an onboarded account, awaiting nothing from the vendor, its card payments active', async () => {
      const { accounts, anOnboardedAccount } = await create();
      const { vendorId, registrationId, accountId } = await anOnboardedAccount();

      const account = await accounts.read(new PaymentAccountId(accountId));

      expect(account).toStrictEqual(
        new PaymentAccount(new VendorId(vendorId), new RegistrationId(registrationId), new PaymentAccountId(accountId), new CardPaymentsEnabled(), new NothingDue(), new DetailsProvided()),
      );
    });
  });
}
