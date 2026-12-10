import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';
import { Merchants } from '../merchant';
import { AccountToken, RegistrationId } from '../payment-accounts';
import { PublishedStorefronts } from '../published-storefronts';
import { StartPaymentAccountRegistration } from './start-payment-account-registration';

@CommandHandler(StartPaymentAccountRegistration)
export class StartPaymentAccountRegistrationHandler implements ICommandHandler<StartPaymentAccountRegistration> {
  constructor(
    private readonly merchants: Merchants,
    private readonly storefronts: PublishedStorefronts,
  ) {}

  async execute(request: StartPaymentAccountRegistration): Promise<void> {
    const vendorId = new VendorId(request.vendorId);
    await this.storefronts.requirePublished(vendorId);
    const merchant = await this.merchants.forVendor(vendorId);
    merchant.startPaymentAccountRegistration(new RegistrationId(request.registrationId), new AccountToken(request.accountToken).value(), new Instant(request.startedAt));
    await this.merchants.save(merchant, vendorId);
  }
}
