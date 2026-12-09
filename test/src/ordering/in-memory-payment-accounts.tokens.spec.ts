import { describe, expect, it } from 'vitest';
import { InMemoryPaymentAccounts, Registration } from '@market-miam/ordering';

const first: Registration = { vendorId: 'vendor-1', registrationId: 'registration-1', accountToken: 'ct_1' };

describe('InMemoryPaymentAccounts account tokens', () => {
  it("refuses a token that already made another registration's account", async () => {
    const accounts = new InMemoryPaymentAccounts();
    await accounts.createFor(first);

    expect(await accounts.createFor({ ...first, registrationId: 'registration-2' })).toBe('refused');
  });

  it('makes one account for a registration, however often it is sent', async () => {
    const accounts = new InMemoryPaymentAccounts();
    await accounts.createFor(first);

    await accounts.createFor(first);

    expect(accounts.accountsMadeFor('registration-1')).toEqual(['acct_registration-1']);
  });
});
