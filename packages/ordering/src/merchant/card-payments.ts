import { Instant } from '@market-miam/common';
import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { Checkout, Payments } from '../payments/payments';
import { MerchantCannotTakePaymentsError } from './merchant-cannot-take-payments.error';
import { PaymentAccountRecord } from './payment-account-record';

export interface CardPayments {
  startCheckout(accountId: PaymentAccountId, checkout: Checkout, payments: Payments): Promise<string>;
  enabled(): boolean;
  recordOn(record: PaymentAccountRecord, observedAt: Instant): void;
}

export class CardPaymentsEnabled implements CardPayments {
  startCheckout(accountId: PaymentAccountId, checkout: Checkout, payments: Payments): Promise<string> {
    return payments.startCheckout(accountId, checkout);
  }

  enabled(): boolean {
    return true;
  }

  recordOn(record: PaymentAccountRecord, observedAt: Instant): void {
    record.enableCardPayments(observedAt);
  }
}

export class CardPaymentsDisabled implements CardPayments {
  async startCheckout(): Promise<string> {
    throw new MerchantCannotTakePaymentsError();
  }

  enabled(): boolean {
    return false;
  }

  recordOn(record: PaymentAccountRecord, observedAt: Instant): void {
    record.disableCardPayments(observedAt);
  }
}
