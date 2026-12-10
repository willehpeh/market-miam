import { AccountCreation, PaymentAccount, PaymentAccounts, Registration } from './payment-accounts';
import { PaymentAccountsUnreachableError } from './payment-accounts-unreachable.error';
import { PaymentAccountId } from './payment-account-id';

type HeldAccount = { account: PaymentAccount; accountToken?: string };

export class InMemoryPaymentAccounts implements PaymentAccounts {
  private readonly held: Map<string, HeldAccount>;
  private reachable = true;

  static accountIdFor(registrationId: string): string {
    return `acct_${registrationId}`;
  }

  constructor(existing: PaymentAccount[] = []) {
    this.held = new Map(existing.map((account) => [account.accountId, { account }]));
  }

  createFor({ vendorId, registrationId: id, accountToken: token }: Registration): Promise<AccountCreation> {
    const registrationId = id.value();
    const accountToken = token.value();
    return this.whenReachable(() => {
      if (this.madeAnotherAccount(accountToken, registrationId)) {
        return Promise.resolve('refused');
      }
      if (this.accountsMadeFor(registrationId).length === 0) {
        const accountId = InMemoryPaymentAccounts.accountIdFor(registrationId);
        this.held.set(accountId, { account: { accountId, vendorId, registrationId, cardPayments: 'inactive' }, accountToken });
      }
      return Promise.resolve('created');
    });
  }

  enableCardPayments(accountId: string): void {
    const held = this.held.get(accountId);
    if (held) {
      this.held.set(accountId, { ...held, account: { ...held.account, cardPayments: 'active' } });
    }
  }

  read(accountId: PaymentAccountId): Promise<PaymentAccount> {
    return this.whenReachable(() => {
      const held = this.held.get(accountId.value());
      if (!held) {
        throw new Error(`No payment account ${accountId.value()}`);
      }
      return Promise.resolve(held.account);
    });
  }

  accountsMadeFor(registrationId: string): string[] {
    return [...this.held.values()]
      .filter(({ account }) => account.registrationId === registrationId)
      .map(({ account }) => account.accountId);
  }

  goUnreachable(): void {
    this.reachable = false;
  }

  comeBack(): void {
    this.reachable = true;
  }

  private madeAnotherAccount(accountToken: string, registrationId: string): boolean {
    return [...this.held.values()].some((held) => held.accountToken === accountToken && held.account.registrationId !== registrationId);
  }

  private whenReachable<T>(call: () => Promise<T>): Promise<T> {
    return this.reachable ? call() : Promise.reject(new PaymentAccountsUnreachableError());
  }
}
