import { PaymentAccount } from './payment-account';

export interface PaymentAccountReading {
  observedBy(observe: (account: PaymentAccount) => Promise<void>): Promise<void>;
}
