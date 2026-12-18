import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { TradingDay } from '../order/trading-day';
import { CardPayments, CardPaymentsDisabled, CardPaymentsEnabled } from './card-payments';
import { MerchantAccount } from './merchant-account';

export class ConnectedAccount implements MerchantAccount {
  constructor(
    private readonly accountId: PaymentAccountId,
    private readonly cardPayments: CardPayments,
    private readonly issueOpen = false,
  ) {}

  takingPayments(): PaymentAccountId {
    return this.cardPayments.through(this.accountId);
  }

  id(): PaymentAccountId {
    return this.accountId;
  }

  is(accountId: PaymentAccountId): boolean {
    return accountId.value() === this.accountId.value();
  }

  takesCardPayments(): boolean {
    return this.cardPayments.areOn();
  }

  tradingOn(day: TradingDay): TradingDay {
    return this.cardPayments.tradingOn(day);
  }

  hasIssue(): boolean {
    return this.issueOpen;
  }

  enabled(): MerchantAccount {
    return new ConnectedAccount(this.accountId, new CardPaymentsEnabled(), this.issueOpen);
  }

  disabled(): MerchantAccount {
    return new ConnectedAccount(this.accountId, new CardPaymentsDisabled(), this.issueOpen);
  }

  withIssueOpen(): MerchantAccount {
    return new ConnectedAccount(this.accountId, this.cardPayments, true);
  }

  withIssueResolved(): MerchantAccount {
    return new ConnectedAccount(this.accountId, this.cardPayments, false);
  }
}
