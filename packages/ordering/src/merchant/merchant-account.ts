import { Url } from '@market-miam/common';
import { Checkout, Payments } from '../payments/payments';
import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { Onboarding, PaymentAccounts } from '../payment-accounts/payment-accounts';
import { MerchantCannotTakePaymentsError } from '../payment-accounts/merchant-cannot-take-payments.error';
import { NotTakingOrdersDay } from '../order/not-taking-orders-day';
import { TradingDay } from '../order/trading-day';
import { NoPaymentAccountError } from './no-payment-account.error';

export interface MerchantAccount {
  startCheckout(checkout: Checkout, payments: Payments): Promise<Url>;
  onboardingLink(onboarding: Onboarding, accounts: PaymentAccounts): Promise<Url>;
  dashboardLink(accounts: PaymentAccounts): Promise<Url>;
  is(accountId: PaymentAccountId): boolean;
  takesCardPayments(): boolean;
  tradingOn(day: TradingDay): TradingDay;
  hasIssue(): boolean;
  enabled(): MerchantAccount;
  disabled(): MerchantAccount;
  withIssueOpen(): MerchantAccount;
  withIssueResolved(): MerchantAccount;
}

export class NoAccount implements MerchantAccount {
  async startCheckout(): Promise<Url> {
    throw new MerchantCannotTakePaymentsError();
  }

  async onboardingLink(): Promise<Url> {
    throw new NoPaymentAccountError();
  }

  async dashboardLink(): Promise<Url> {
    throw new NoPaymentAccountError();
  }

  is(): boolean {
    return false;
  }

  takesCardPayments(): boolean {
    return false;
  }

  tradingOn(): TradingDay {
    return new NotTakingOrdersDay();
  }

  hasIssue(): boolean {
    return false;
  }

  enabled(): MerchantAccount {
    return this;
  }

  disabled(): MerchantAccount {
    return this;
  }

  withIssueOpen(): MerchantAccount {
    return this;
  }

  withIssueResolved(): MerchantAccount {
    return this;
  }
}
