import { Clock } from '@market-miam/common';
import { CommandGateway } from '@market-miam/event-sourcing';
import { FailPaymentAccountRegistration } from '../fail-payment-account-registration';
import { StartedRegistration } from './started-registration';

export class RegistrationFailures {
  constructor(
    private readonly commands: CommandGateway,
    private readonly clock: Clock,
  ) {}

  fail({ vendorId, registrationId }: StartedRegistration): Promise<void> {
    return this.commands.execute(new FailPaymentAccountRegistration(vendorId, registrationId.value(), this.clock.now().value()));
  }
}
