import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { Checkout, Payments } from '../payments/payments';
import { CardPayments } from './card-payments';
import { MerchantCannotTakePaymentsError } from './merchant-cannot-take-payments.error';
import { MerchantAccount } from './merchant-account';

export class CurrentAccount implements MerchantAccount {
  private cardPayments: CardPayments = 'inactive';
  private issueOpen = false;

  constructor(private readonly accountId: PaymentAccountId) {}

  async startCheckout(checkout: Checkout, payments: Payments): Promise<string> {
    if (this.cardPayments !== 'active') {
      throw new MerchantCannotTakePaymentsError();
    }
    return payments.startCheckout(this.accountId, checkout);
  }

  is(accountId: PaymentAccountId): boolean {
    return accountId.value() === this.accountId.value();
  }

  cardPaymentsChangeWith(cardPayments: CardPayments): boolean {
    return cardPayments !== this.cardPayments;
  }

  issueChangesWith(informationDueBy: string | undefined): boolean {
    if (this.issueOpen) {
      return informationDueBy === undefined;
    }
    return informationDueBy !== undefined && this.cardPayments === 'active';
  }

  enable(): void {
    this.cardPayments = 'active';
  }

  disable(): void {
    this.cardPayments = 'inactive';
  }

  openIssue(): void {
    this.issueOpen = true;
  }

  resolveIssue(): void {
    this.issueOpen = false;
  }
}
