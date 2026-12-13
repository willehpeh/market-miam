import { Url } from '@market-miam/common';
import { Checkout, Payments } from '../payments/payments';
import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { Onboarding, PaymentAccounts } from '../payment-accounts/payment-accounts';
import { MerchantCannotTakePaymentsError } from '../payment-accounts/merchant-cannot-take-payments.error';
import { NotTakingOrdersDay } from '../order/not-taking-orders-day';
import { TradingDay } from '../order/trading-day';
import { MerchantAccount } from './merchant-account';

export class EnabledAccount implements MerchantAccount {
  constructor(
    private readonly accountId: PaymentAccountId,
    private readonly issueOpen = false,
  ) {}

  startCheckout(checkout: Checkout, payments: Payments): Promise<Url> {
    return payments.startCheckout(this.accountId, checkout);
  }

  onboardingLink(onboarding: Onboarding, accounts: PaymentAccounts): Promise<Url> {
    return accounts.onboardingLinkFor(this.accountId, onboarding);
  }

  dashboardLink(accounts: PaymentAccounts): Promise<Url> {
    return accounts.dashboardLinkFor(this.accountId);
  }

  is(accountId: PaymentAccountId): boolean {
    return accountId.value() === this.accountId.value();
  }

  takesCardPayments(): boolean {
    return true;
  }

  tradingOn(day: TradingDay): TradingDay {
    return day;
  }

  hasIssue(): boolean {
    return this.issueOpen;
  }

  enabled(): MerchantAccount {
    return this;
  }

  disabled(): MerchantAccount {
    return new DisabledAccount(this.accountId, this.issueOpen);
  }

  withIssueOpen(): MerchantAccount {
    return new EnabledAccount(this.accountId, true);
  }

  withIssueResolved(): MerchantAccount {
    return new EnabledAccount(this.accountId, false);
  }
}

export class DisabledAccount implements MerchantAccount {
  constructor(
    private readonly accountId: PaymentAccountId,
    private readonly issueOpen = false,
  ) {}

  async startCheckout(): Promise<Url> {
    throw new MerchantCannotTakePaymentsError();
  }

  onboardingLink(onboarding: Onboarding, accounts: PaymentAccounts): Promise<Url> {
    return accounts.onboardingLinkFor(this.accountId, onboarding);
  }

  dashboardLink(accounts: PaymentAccounts): Promise<Url> {
    return accounts.dashboardLinkFor(this.accountId);
  }

  is(accountId: PaymentAccountId): boolean {
    return accountId.value() === this.accountId.value();
  }

  takesCardPayments(): boolean {
    return false;
  }

  tradingOn(): TradingDay {
    return new NotTakingOrdersDay();
  }

  hasIssue(): boolean {
    return this.issueOpen;
  }

  enabled(): MerchantAccount {
    return new EnabledAccount(this.accountId, this.issueOpen);
  }

  disabled(): MerchantAccount {
    return this;
  }

  withIssueOpen(): MerchantAccount {
    return new DisabledAccount(this.accountId, true);
  }

  withIssueResolved(): MerchantAccount {
    return new DisabledAccount(this.accountId, false);
  }
}
