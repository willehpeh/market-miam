import { AccountCreation, PaymentAccount, PaymentAccounts, Registration } from './payment-accounts';
import { PaymentAccountsUnreachableError } from './payment-accounts-unreachable.error';

export class InMemoryPaymentAccounts implements PaymentAccounts {
  private readonly created: Registration[] = [];
  private readonly accountsById: Map<string, PaymentAccount>;
  private reachable = true;

  static accountIdFor(registrationId: string): string {
    return `acct_${registrationId}`;
  }

  constructor(existing: PaymentAccount[] = []) {
    this.accountsById = new Map(existing.map((account) => [account.accountId, account]));
  }

  createFor({ vendorId, registrationId, accountToken }: Registration): Promise<AccountCreation> {
    return this.whenReachable(() => {
      if (this.madeAnotherAccount(accountToken, registrationId)) {
        return Promise.resolve('refused');
      }
      if (this.alreadyMadeFor(registrationId)) {
        return Promise.resolve('created');
      }
      this.created.push({ vendorId, registrationId, accountToken });
      const accountId = InMemoryPaymentAccounts.accountIdFor(registrationId);
      this.accountsById.set(accountId, { accountId, vendorId, registrationId, cardPayments: 'inactive' });
      return Promise.resolve('created');
    });
  }

  enableCardPayments(accountId: string): void {
    const account = this.accountsById.get(accountId);
    if (account) {
      this.accountsById.set(accountId, { ...account, cardPayments: 'active' });
    }
  }

  find(accountId: string): Promise<PaymentAccount | undefined> {
    return this.whenReachable(() => Promise.resolve(this.accountsById.get(accountId)));
  }

  goUnreachable(): void {
    this.reachable = false;
  }

  comeBack(): void {
    this.reachable = true;
  }

  all(): Registration[] {
    return this.created.slice();
  }

  private madeAnotherAccount(accountToken: string, registrationId: string): boolean {
    return this.created.some((made) => made.accountToken === accountToken && made.registrationId !== registrationId);
  }

  private alreadyMadeFor(registrationId: string): boolean {
    return this.created.some((made) => made.registrationId === registrationId);
  }

  private whenReachable<T>(call: () => Promise<T>): Promise<T> {
    return this.reachable ? call() : Promise.reject(new PaymentAccountsUnreachableError());
  }
}
