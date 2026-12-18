import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { MerchantCannotTakePaymentsError } from '../payment-accounts/merchant-cannot-take-payments.error';
import { NotTakingOrdersDay } from '../order/not-taking-orders-day';
import { TradingDay } from '../order/trading-day';

export interface CardPayments {
  through(accountId: PaymentAccountId): PaymentAccountId;
  areOn(): boolean;
  tradingOn(day: TradingDay): TradingDay;
}

export class CardPaymentsEnabled implements CardPayments {
  through(accountId: PaymentAccountId): PaymentAccountId {
    return accountId;
  }

  areOn(): boolean {
    return true;
  }

  tradingOn(day: TradingDay): TradingDay {
    return day;
  }
}

export class CardPaymentsDisabled implements CardPayments {
  through(): PaymentAccountId {
    throw new MerchantCannotTakePaymentsError();
  }

  areOn(): boolean {
    return false;
  }

  tradingOn(): TradingDay {
    return new NotTakingOrdersDay();
  }
}
