import { SignInAddress } from '@market-miam/common';
import { Account, Accounts } from '../ops/accounts/accounts';

export class FakeAccounts implements Accounts {
  constructor(private readonly accounts: Account[] = []) {}

  all(): Promise<Account[]> {
    return Promise.resolve(this.accounts);
  }

  anySignsInAt(address: SignInAddress): Promise<boolean> {
    return Promise.resolve(this.accounts.some(({ email }) => email !== null && address.equals(new SignInAddress(email))));
  }
}
