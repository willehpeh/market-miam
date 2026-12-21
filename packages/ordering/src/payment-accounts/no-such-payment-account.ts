import { PaymentAccountReading } from './payment-account-reading';

export class NoSuchPaymentAccount implements PaymentAccountReading {
  async observedBy(): Promise<void> {
    return;
  }
}
