import { PaymentAccountRequest } from './payment-account-request';
import { StartedRegistration } from '../payment-accounts';

export abstract class PaymentAccountRequests {
  abstract prepare(started: StartedRegistration): Promise<PaymentAccountRequest>;
}
