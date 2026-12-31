import { Command } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { FailPaymentAccountRegistration } from '../fail-payment-account-registration';
import { PaymentAccountRequest } from './payment-account-request';
import { StartedRegistration } from '../payment-accounts';

export class UndeliverableRequest implements PaymentAccountRequest {
  constructor(
    private readonly started: StartedRegistration,
    private readonly clock: Clock,
  ) {}

  deliver(): Promise<Command<unknown>[]> {
    const { vendorId, registrationId } = this.started;
    return Promise.resolve([new FailPaymentAccountRegistration(vendorId.value(), registrationId.value(), this.clock.now().value())]);
  }
}
