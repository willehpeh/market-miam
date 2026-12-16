import { PaymentAccountRequest } from './payment-account-request';
import { StartedRegistration } from './started-registration';

export abstract class PaymentAccountRequests {
  abstract prepare(started: StartedRegistration): Promise<PaymentAccountRequest>;
}
