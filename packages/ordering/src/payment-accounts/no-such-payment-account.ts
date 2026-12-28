import { PaymentAccountReading } from './payment-account-reading';

export class NoSuchPaymentAccount implements PaymentAccountReading {
  observedBy<T>(): T[] {
    return [];
  }
}
