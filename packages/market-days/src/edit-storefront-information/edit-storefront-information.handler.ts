import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock, PhoneNumber } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';
import { EditStorefrontInformation } from './edit-storefront-information';
import { StorefrontDescription, StorefrontName, Storefronts } from '../storefront';

@CommandHandler(EditStorefrontInformation)
export class EditStorefrontInformationHandler implements ICommandHandler<EditStorefrontInformation> {
  constructor(
    private readonly storefronts: Storefronts,
    private readonly clock: Clock,
  ) {}

  async execute(command: EditStorefrontInformation): Promise<void> {
    const vendorId = new VendorId(command.vendorId);
    const storefront = await this.storefronts.forVendor(vendorId);
    storefront.editInformation(
      new StorefrontName(command.name),
      new StorefrontDescription(command.description),
      new PhoneNumber(command.phone),
      this.clock.now(),
    );
    await this.storefronts.save(storefront, vendorId);
  }
}
