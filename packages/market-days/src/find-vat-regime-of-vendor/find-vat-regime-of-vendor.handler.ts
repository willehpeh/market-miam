import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { VendorId } from '@market-miam/shared-kernel';
import { Vendors } from '../vendor';
import { FindVatRegimeOfVendor } from './find-vat-regime-of-vendor';

@QueryHandler(FindVatRegimeOfVendor)
export class FindVatRegimeOfVendorHandler implements IQueryHandler<FindVatRegimeOfVendor> {
  constructor(private readonly vendors: Vendors) {}

  async execute({ vendorId }: FindVatRegimeOfVendor): Promise<string | undefined> {
    const vendor = await this.vendors.forVendor(new VendorId(vendorId));
    return vendor.hasCompleteLegalIdentity() ? vendor.vatRegime().value() : undefined;
  }
}
