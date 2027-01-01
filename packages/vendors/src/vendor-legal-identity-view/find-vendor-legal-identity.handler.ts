import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Option } from '@market-miam/common';
import { FindVendorLegalIdentity } from './find-vendor-legal-identity';
import { VendorLegalIdentityView } from './vendor-legal-identity-view';
import { VendorLegalIdentityViews } from './vendor-legal-identity-views';

@QueryHandler(FindVendorLegalIdentity)
export class FindVendorLegalIdentityHandler implements IQueryHandler<FindVendorLegalIdentity> {
  constructor(private readonly views: VendorLegalIdentityViews) {}

  async execute(query: FindVendorLegalIdentity): Promise<Option<VendorLegalIdentityView>> {
    return Option.of(await this.views.findByVendor(query.vendorId));
  }
}
