import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Option } from '@market-miam/common';
import { FindVendorStorefront } from './find-vendor-storefront';
import { VendorStorefrontView } from './vendor-storefront-view';
import { VendorStorefrontViews } from './vendor-storefront-views';

@QueryHandler(FindVendorStorefront)
export class FindVendorStorefrontHandler implements IQueryHandler<FindVendorStorefront> {
  constructor(private readonly views: VendorStorefrontViews) {}

  async execute({ vendorId }: FindVendorStorefront): Promise<Option<VendorStorefrontView>> {
    return Option.of(await this.views.findByVendor(vendorId));
  }
}
