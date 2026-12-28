import { Clock } from '@market-miam/common';
import { FailPaymentAccountRegistration } from '../fail-payment-account-registration';
import { StartedRegistration } from '../payment-accounts';

export class RegistrationFailures {
  constructor(private readonly clock: Clock) {}

  failureOf({ vendorId, registrationId }: StartedRegistration): FailPaymentAccountRegistration {
    return new FailPaymentAccountRegistration(vendorId, registrationId.value(), this.clock.now().value());
  }
}
