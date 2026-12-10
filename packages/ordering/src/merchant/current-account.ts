import { Url } from '@market-miam/common';
import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { Checkout, Payments } from '../payments/payments';
import { CardPayments, CardPaymentsDisabled, CardPaymentsEnabled } from '../payment-accounts/card-payments';
import { MerchantAccount } from './merchant-account';

export class CurrentAccount implements MerchantAccount {
  private cardPayments: CardPayments = new CardPaymentsDisabled();
  private issueOpen = false;

  constructor(private readonly accountId: PaymentAccountId) {}

  startCheckout(checkout: Checkout, payments: Payments): Promise<Url> {
    return this.cardPayments.startCheckout(this.accountId, checkout, payments);
  }

  is(accountId: PaymentAccountId): boolean {
    return accountId.value() === this.accountId.value();
  }

  takesCardPayments(): boolean {
    return this.cardPayments.enabled();
  }

  hasIssue(): boolean {
    return this.issueOpen;
  }

  enable(): void {
    this.cardPayments = new CardPaymentsEnabled();
  }

  disable(): void {
    this.cardPayments = new CardPaymentsDisabled();
  }

  openIssue(): void {
    this.issueOpen = true;
  }

  resolveIssue(): void {
    this.issueOpen = false;
  }
}
