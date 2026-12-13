import { Clock } from '@market-miam/common';
import { CheckpointedProcessor, CommandGateway, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { FailPaymentAccountRegistration } from '../fail-payment-account-registration';
import { PaymentAccountRegistrationStarted } from '../merchant/events';
import { AccountToken, PaymentAccounts, Registration, RegistrationId } from '../payment-accounts';
import { PublishedStorefronts, StorefrontAddresses } from '../published-storefronts';
import { VendorId } from '@market-miam/shared-kernel';

@CheckpointedProcessor('creates-payment-accounts')
export class CreatesPaymentAccounts implements Processor {
  constructor(
    private readonly accounts: PaymentAccounts,
    private readonly commands: CommandGateway,
    private readonly clock: Clock,
    private readonly storefronts: PublishedStorefronts,
    private readonly addresses: StorefrontAddresses,
  ) {}

  async handle(event: StoredEvent<PaymentAccountRegistrationStarted>): Promise<void> {
    const { vendorId, registrationId, accountToken } = event.payload;
    const businessUrl = this.addresses.home(await this.storefronts.subdomainOf(new VendorId(vendorId)));
    const registration = { vendorId, registrationId: new RegistrationId(registrationId), accountToken: new AccountToken(accountToken), businessUrl };
    if ((await this.accounts.createFor(registration)) === 'refused') {
      await this.fail(registration);
    }
  }

  eventTypes(): string[] {
    return ['PaymentAccountRegistrationStarted'];
  }

  private fail({ vendorId, registrationId }: Registration): Promise<void> {
    return this.commands.execute(new FailPaymentAccountRegistration(vendorId, registrationId.value(), this.clock.now().value()));
  }
}
