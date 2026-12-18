import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { MerchantCannotTakePaymentsError } from '../payment-accounts/merchant-cannot-take-payments.error';
import { NotTakingOrdersDay } from '../order/not-taking-orders-day';
import { TradingDay } from '../order/trading-day';
import { MerchantAccount } from './merchant-account';

export class EnabledAccount implements MerchantAccount {
  constructor(
    private readonly accountId: PaymentAccountId,
    private readonly issueOpen = false,
  ) {}

  takingPayments(): PaymentAccountId {
    return this.accountId;
  }

  id(): PaymentAccountId {
    return this.accountId;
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

  takingPayments(): PaymentAccountId {
    throw new MerchantCannotTakePaymentsError();
  }

  id(): PaymentAccountId {
    return this.accountId;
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
