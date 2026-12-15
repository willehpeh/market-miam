import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { VendorId } from '@market-miam/shared-kernel';
import { SetVatRates } from './set-vat-rates';
import { Catalogues, VatRates } from '../catalogue';
import { Vendors } from '../vendor';

@CommandHandler(SetVatRates)
export class SetVatRatesHandler implements ICommandHandler<SetVatRates> {
  constructor(
    private readonly catalogues: Catalogues,
    private readonly vendors: Vendors,
  ) {}

  async execute(command: SetVatRates): Promise<void> {
    const vendorId = new VendorId(command.vendorId);
    const rates = VatRates.fromBasisPoints(command.usualVatBasisPoints, command.dishVatBasisPoints);
    const vendor = await this.vendors.forVendor(vendorId);
    const catalogue = await this.catalogues.forVendor(vendorId);
    catalogue.setVatRates(rates, vendor.vatRegime());
    await this.catalogues.save(catalogue, vendorId);
  }
}
