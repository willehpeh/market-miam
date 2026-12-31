import { VendorId } from '@market-miam/shared-kernel';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { Url } from '@market-miam/common';
import { AccountToken, PaymentAccounts, RegistrationId } from '@market-miam/ordering';
import { StripeNotices } from './stripe-notices';

export type StripeAccountsUnderTest = {
  accounts: PaymentAccounts;
  newAccountToken(): Promise<string>;
  accountsMadeFor(registrationId: string): Promise<string[]>;
  notices: StripeNotices;
};

export function stripeAccountNoticesContract(name: string, create: () => StripeAccountsUnderTest | Promise<StripeAccountsUnderTest>): void {
  describe(`Stripe account notices contract: ${name}`, () => {
    it('raises an account created on the platform once an account is made for a registration', async () => {
      const { accounts, newAccountToken, accountsMadeFor, notices } = await create();
      const registrationId = `registration-${randomUUID()}`;

      await accounts.createFor({
        vendorId: new VendorId('vendor-1'),
        registrationId: new RegistrationId(registrationId),
        accountToken: new AccountToken(await newAccountToken()),
        businessUrl: new Url('https://chez-sonde.marketmiam.test/'),
      });

      const [accountId] = await accountsMadeFor(registrationId);
      expect(await notices.of('v2.core.account.created', accountId)).toEqual({ type: 'v2.core.account.created', relatedObject: accountId });
    });
  });
}
