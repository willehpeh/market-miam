import { describe, expect, it } from 'vitest';
import { InMemoryPaymentAccounts, PaymentAccountsUnreachableError, Registration } from '@market-miam/ordering';

const registration: Registration = { vendorId: 'vendor-1', registrationId: 'registration-1', accountToken: 'ct_1' };

describe('InMemoryPaymentAccounts outage', () => {
  it('refuses every call while unreachable', async () => {
    const accounts = new InMemoryPaymentAccounts();

    accounts.goUnreachable();

    await expect(accounts.createFor(registration)).rejects.toThrow(PaymentAccountsUnreachableError);
    await expect(accounts.find('acct_registration-1')).rejects.toThrow(PaymentAccountsUnreachableError);
  });

  it('answers again once it has come back', async () => {
    const accounts = new InMemoryPaymentAccounts();

    accounts.goUnreachable();
    accounts.comeBack();

    expect(await accounts.createFor(registration)).toBe('created');
  });
});
