import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { VendorId } from '@market-miam/shared-kernel';
import { Vendors } from '../vendor';
import { HasCompleteLegalIdentity } from './has-complete-legal-identity';

@QueryHandler(HasCompleteLegalIdentity)
export class HasCompleteLegalIdentityHandler implements IQueryHandler<HasCompleteLegalIdentity> {
  constructor(private readonly vendors: Vendors) {}

  async execute({ vendorId }: HasCompleteLegalIdentity): Promise<boolean> {
    const vendor = await this.vendors.forVendor(new VendorId(vendorId));
    return vendor.hasCompleteLegalIdentity();
  }
}
