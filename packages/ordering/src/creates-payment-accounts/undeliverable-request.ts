import { Command } from '@nestjs/cqrs';
import { PaymentAccountRequest } from './payment-account-request';
import { RegistrationFailures } from './registration-failures';
import { StartedRegistration } from '../payment-accounts';

export class UndeliverableRequest implements PaymentAccountRequest {
  constructor(
    private readonly started: StartedRegistration,
    private readonly failures: RegistrationFailures,
  ) {}

  send(): Promise<Command<unknown>[]> {
    return Promise.resolve([this.failures.failureOf(this.started)]);
  }
}
