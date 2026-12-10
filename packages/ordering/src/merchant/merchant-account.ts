import { Url } from '@market-miam/common';
import { Checkout, Payments } from '../payments/payments';
import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { MerchantCannotTakePaymentsError } from '../payment-accounts/merchant-cannot-take-payments.error';

export interface MerchantAccount {
  startCheckout(checkout: Checkout, payments: Payments): Promise<Url>;
  is(accountId: PaymentAccountId): boolean;
  takesCardPayments(): boolean;
  hasIssue(): boolean;
  enable(): void;
  disable(): void;
  openIssue(): void;
  resolveIssue(): void;
}

export class NoAccount implements MerchantAccount {
  async startCheckout(): Promise<Url> {
    throw new MerchantCannotTakePaymentsError();
  }

  is(): boolean {
    return false;
  }

  takesCardPayments(): boolean {
    return false;
  }

  hasIssue(): boolean {
    return false;
  }

  enable(): void {}

  disable(): void {}

  openIssue(): void {}

  resolveIssue(): void {}
}
