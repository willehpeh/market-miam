import { VendorId } from '@market-miam/shared-kernel';
import { Url } from '@market-miam/common';
import { randomUUID } from 'node:crypto';
import { AccountToken, InMemoryPaymentAccounts, RegistrationId } from '@market-miam/ordering';
import { paymentAccountsContract } from './payment-accounts.contract';

paymentAccountsContract('InMemoryPaymentAccounts', () => {
  const accounts = new InMemoryPaymentAccounts();
  let tokens = 0;
  return {
    accounts,
    newAccountToken: async () => `ct_${++tokens}`,
    accountsMadeFor: async (registrationId) => accounts.accountsMadeFor(registrationId),
    businessUrlOf: async (accountId) => accounts.businessUrlOf(accountId),
    anOnboardedAccount: async () => {
      const registrationId = `registration-${randomUUID()}`;
      await accounts.createFor({ vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId(registrationId), accountToken: new AccountToken(`ct_${++tokens}`), businessUrl: new Url('https://chez-sonde.marketmiam.test/') });
      const accountId = InMemoryPaymentAccounts.accountIdFor(registrationId);
      accounts.completeOnboarding(accountId);
      return { vendorId: 'vendor-1', registrationId, accountId };
    },
  };
});
