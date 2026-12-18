import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { MerchantCannotTakePaymentsError } from '../payment-accounts/merchant-cannot-take-payments.error';
import { NotTakingOrdersDay } from '../order/not-taking-orders-day';
import { TradingDay } from '../order/trading-day';
import { NoPaymentAccountError } from './no-payment-account.error';

export interface MerchantAccount {
  takingPayments(): PaymentAccountId;
  id(): PaymentAccountId;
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
  takingPayments(): PaymentAccountId {
    throw new MerchantCannotTakePaymentsError();
  }

  id(): PaymentAccountId {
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
