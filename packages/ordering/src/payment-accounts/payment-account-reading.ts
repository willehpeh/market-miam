import { PaymentAccount } from './payment-account';

export interface PaymentAccountReading {
  observedBy<T>(observe: (account: PaymentAccount) => T[]): T[];
}
