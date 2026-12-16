import { PaymentAccountRequest } from './payment-account-request';
import { RegistrationFailures } from './registration-failures';
import { StartedRegistration } from '../payment-accounts';

export class UndeliverableRequest implements PaymentAccountRequest {
  constructor(
    private readonly started: StartedRegistration,
    private readonly failures: RegistrationFailures,
  ) {}

  send(): Promise<void> {
    return this.failures.record(this.started);
  }
}
