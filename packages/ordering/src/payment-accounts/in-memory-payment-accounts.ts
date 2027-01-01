import { VendorId } from '@market-miam/shared-kernel';
import { PaymentAccountReading } from './payment-account-reading';
import { NoSuchPaymentAccount } from './no-such-payment-account';
import { CardPayments, CardPaymentsDisabled, CardPaymentsEnabled } from './card-payments';
import { NothingDue } from './requirements';
import { Details, DetailsAwaited, DetailsProvided } from './details';
import { Url } from '@market-miam/common';
import { AccountCreation, Onboarding, PaymentAccounts, Registration } from './payment-accounts';
import { PaymentAccountsUnreachableError } from './payment-accounts-unreachable.error';
import { PaymentAccount } from './payment-account';
import { PaymentAccountId } from './payment-account-id';
import { RegistrationId } from './registration-id';

export type ExistingAccount = { vendorId: string; registrationId: string; accountId: string };

type KnownAccount = ExistingAccount & { cardPayments: CardPayments; details: Details; accountToken?: string; businessUrl?: string };

export type StartedOnboarding = { accountId: string; returnAddress: string; refreshAddress: string };

export class InMemoryPaymentAccounts implements PaymentAccounts {
  private readonly accounts: Map<string, KnownAccount>;
  private readonly onboardings = new Map<string, StartedOnboarding>();
  private readonly dashboards = new Map<string, string>();
  private reachable = true;

  static accountIdFor(registrationId: string): string {
    return `acct_${registrationId}`;
  }

  constructor(existing: ExistingAccount[] = []) {
    this.accounts = new Map(existing.map((account) => [account.accountId, { ...account, cardPayments: new CardPaymentsDisabled(), details: new DetailsAwaited() }]));
  }

  createFor({ vendorId, registrationId: id, accountToken: token, businessUrl }: Registration): Promise<AccountCreation> {
    const registrationId = id.value();
    const accountToken = token.value();
    return this.whenReachable(() => {
      if (this.madeAnotherAccount(accountToken, registrationId)) {
        return Promise.resolve('refused');
      }
      if (this.accountsMadeFor(registrationId).length === 0) {
        const accountId = InMemoryPaymentAccounts.accountIdFor(registrationId);
        this.accounts.set(accountId, { accountId, vendorId: vendorId.value(), registrationId, cardPayments: new CardPaymentsDisabled(), details: new DetailsAwaited(), accountToken, businessUrl: businessUrl.value() });
      }
      return Promise.resolve('created');
    });
  }

  completeOnboarding(accountId: string): void {
    const account = this.accounts.get(accountId);
    if (account) {
      this.accounts.set(accountId, { ...account, cardPayments: new CardPaymentsEnabled(), details: new DetailsProvided() });
    }
  }

  disableCardPayments(accountId: string): void {
    const account = this.accounts.get(accountId);
    if (account) {
      this.accounts.set(accountId, { ...account, cardPayments: new CardPaymentsDisabled() });
    }
  }

  read(accountId: PaymentAccountId): Promise<PaymentAccountReading> {
    return this.whenReachable(() => {
      const account = this.accounts.get(accountId.value());
      if (!account) {
        return Promise.resolve<PaymentAccountReading>(new NoSuchPaymentAccount());
      }
      return Promise.resolve(
        new PaymentAccount(
          new VendorId(account.vendorId),
          new RegistrationId(account.registrationId),
          accountId,
          account.cardPayments,
          new NothingDue(),
          account.details,
        ),
      );
    });
  }

  async onboardingLinkFor(accountId: PaymentAccountId, { returnAddress, refreshAddress }: Onboarding): Promise<Url> {
    const link = `https://payments.test/onboarding/${accountId.value()}/${this.onboardings.size + 1}`;
    this.onboardings.set(link, { accountId: accountId.value(), returnAddress: returnAddress.value(), refreshAddress: refreshAddress.value() });
    return new Url(link);
  }

  async dashboardLinkFor(accountId: PaymentAccountId): Promise<Url> {
    const link = `https://payments.test/dashboard/${accountId.value()}/${this.dashboards.size + 1}`;
    this.dashboards.set(link, accountId.value());
    return new Url(link);
  }

  dashboardAt(link: string): string | undefined {
    return this.dashboards.get(link);
  }

  onboardingAt(link: string): StartedOnboarding | undefined {
    return this.onboardings.get(link);
  }

  businessUrlOf(accountId: string): string | undefined {
    return this.accounts.get(accountId)?.businessUrl;
  }

  accountsMadeFor(registrationId: string): string[] {
    return [...this.accounts.values()].filter((account) => account.registrationId === registrationId).map((account) => account.accountId);
  }

  goUnreachable(): void {
    this.reachable = false;
  }

  comeBack(): void {
    this.reachable = true;
  }

  private madeAnotherAccount(accountToken: string, registrationId: string): boolean {
    return [...this.accounts.values()].some((account) => account.accountToken === accountToken && account.registrationId !== registrationId);
  }

  private whenReachable<T>(call: () => Promise<T>): Promise<T> {
    return this.reachable ? call() : Promise.reject(new PaymentAccountsUnreachableError());
  }
}
