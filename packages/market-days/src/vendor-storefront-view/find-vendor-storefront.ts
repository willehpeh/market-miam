import { Query } from '@nestjs/cqrs';
import { Option } from '@market-miam/common';
import { VendorStorefrontView } from './vendor-storefront-view';

export class FindVendorStorefront extends Query<Option<VendorStorefrontView>> {
  constructor(public readonly vendorId: string) {
    super();
  }
}
