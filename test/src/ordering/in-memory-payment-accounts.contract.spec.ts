import { InMemoryPaymentAccounts } from '@market-miam/ordering';
import { paymentAccountsContract } from './payment-accounts.contract';

paymentAccountsContract('InMemoryPaymentAccounts', () => {
  const accounts = new InMemoryPaymentAccounts();
  let tokens = 0;
  return {
    accounts,
    newAccountToken: async () => `ct_${++tokens}`,
    accountsMadeFor: async (registrationId) => accounts.accountsMadeFor(registrationId),
  };
});
