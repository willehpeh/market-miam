import { Clock } from '@market-miam/common';
import { CommandGateway } from '@market-miam/event-sourcing';
import { FailPaymentAccountRegistration } from '../fail-payment-account-registration';
import { StartedRegistration } from '../payment-accounts';

export class RegistrationFailures {
  constructor(
    private readonly commands: CommandGateway,
    private readonly clock: Clock,
  ) {}

  record({ vendorId, registrationId }: StartedRegistration): Promise<void> {
    return this.commands.execute(new FailPaymentAccountRegistration(vendorId, registrationId.value(), this.clock.now().value()));
  }
}
