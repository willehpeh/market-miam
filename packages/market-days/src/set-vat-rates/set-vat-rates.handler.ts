import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { VatRate, VendorId } from '@market-miam/shared-kernel';
import { SetVatRates } from './set-vat-rates';
import { Catalogues } from '../catalogue';

@CommandHandler(SetVatRates)
export class SetVatRatesHandler implements ICommandHandler<SetVatRates> {
  constructor(private readonly catalogues: Catalogues) {
  }

  async execute(command: SetVatRates): Promise<void> {
    const vendorId = new VendorId(command.vendorId);
    const usualRate = VatRate.fromBasisPoints(command.usualVatBasisPoints);
    const dishRates = new Map(Object.entries(command.dishVatBasisPoints).map(([itemId, points]) => [itemId, VatRate.fromBasisPoints(points)]));
    const catalogue = await this.catalogues.forVendor(vendorId);
    catalogue.setVatRates(usualRate, dishRates);
    await this.catalogues.save(catalogue, vendorId);
  }
}
