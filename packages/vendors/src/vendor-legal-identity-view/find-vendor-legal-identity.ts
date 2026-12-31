import { Query } from '@nestjs/cqrs';
import { Option } from '@market-miam/common';
import { VendorLegalIdentityView } from './vendor-legal-identity-view';

export class FindVendorLegalIdentity extends Query<Option<VendorLegalIdentityView>> {
  constructor(public readonly vendorId: string) {
    super();
  }
}
