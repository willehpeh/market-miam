import { Clock, Url } from '@market-miam/common';
import { CheckpointedProcessor, CommandGateway, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { VendorId } from '@market-miam/shared-kernel';
import { FailPaymentAccountRegistration } from '../fail-payment-account-registration';
import { PaymentAccountRegistrationStarted } from '../merchant/events';
import { AccountToken, PaymentAccounts, Registration, RegistrationId } from '../payment-accounts';
import { PublishedStorefronts, StorefrontAddresses } from '../published-storefronts';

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
    const registration = await this.registrationFrom(event.payload);
    if ((await this.accounts.createFor(registration)) === 'refused') {
      await this.fail(registration);
    }
  }

  eventTypes(): string[] {
    return ['PaymentAccountRegistrationStarted'];
  }

  private async registrationFrom({ vendorId, registrationId, accountToken }: PaymentAccountRegistrationStarted['payload']): Promise<Registration> {
    return {
      vendorId,
      registrationId: new RegistrationId(registrationId),
      accountToken: new AccountToken(accountToken),
      businessUrl: await this.storefrontHomeOf(vendorId),
    };
  }

  private async storefrontHomeOf(vendorId: string): Promise<Url> {
    return this.addresses.home(await this.storefronts.subdomainOf(new VendorId(vendorId)));
  }

  private fail({ vendorId, registrationId }: Registration): Promise<void> {
    return this.commands.execute(new FailPaymentAccountRegistration(vendorId, registrationId.value(), this.clock.now().value()));
  }
}
