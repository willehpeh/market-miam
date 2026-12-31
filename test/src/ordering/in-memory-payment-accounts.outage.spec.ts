import { VendorId } from '@market-miam/shared-kernel';
import { Url } from '@market-miam/common';
import { describe, expect, it } from 'vitest';
import { AccountToken, InMemoryPaymentAccounts, PaymentAccountId, PaymentAccountsUnreachableError, Registration, RegistrationId } from '@market-miam/ordering';

const registration: Registration = { vendorId: new VendorId('vendor-1'), registrationId: new RegistrationId('registration-1'), accountToken: new AccountToken('ct_1'), businessUrl: new Url('https://chez-sonde.marketmiam.test/') };

describe('InMemoryPaymentAccounts outage', () => {
  it('refuses every call while unreachable', async () => {
    const accounts = new InMemoryPaymentAccounts();

    accounts.goUnreachable();

    await expect(accounts.createFor(registration)).rejects.toThrow(PaymentAccountsUnreachableError);
    await expect(accounts.read(new PaymentAccountId('acct_registration-1'))).rejects.toThrow(PaymentAccountsUnreachableError);
  });

  it('answers again once it has come back', async () => {
    const accounts = new InMemoryPaymentAccounts();

    accounts.goUnreachable();
    accounts.comeBack();

    expect(await accounts.createFor(registration)).toBe('created');
  });
});
