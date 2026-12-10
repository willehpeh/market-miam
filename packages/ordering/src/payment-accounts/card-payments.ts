import { Instant } from '@market-miam/common';
import { PaymentAccountId } from './payment-account-id';
import { Checkout, Payments } from '../payments/payments';
import { MerchantCannotTakePaymentsError } from './merchant-cannot-take-payments.error';
import { PaymentAccountObserver } from './payment-account-observer';

export interface CardPayments {
  startCheckout(accountId: PaymentAccountId, checkout: Checkout, payments: Payments): Promise<string>;
  enabled(): boolean;
  describeTo(observer: PaymentAccountObserver, observedAt: Instant): void;
}

export class CardPaymentsEnabled implements CardPayments {
  startCheckout(accountId: PaymentAccountId, checkout: Checkout, payments: Payments): Promise<string> {
    return payments.startCheckout(accountId, checkout);
  }

  enabled(): boolean {
    return true;
  }

  describeTo(observer: PaymentAccountObserver, observedAt: Instant): void {
    observer.cardPaymentsEnabled(observedAt);
  }
}

export class CardPaymentsDisabled implements CardPayments {
  async startCheckout(): Promise<string> {
    throw new MerchantCannotTakePaymentsError();
  }

  enabled(): boolean {
    return false;
  }

  describeTo(observer: PaymentAccountObserver, observedAt: Instant): void {
    observer.cardPaymentsDisabled(observedAt);
  }
}
