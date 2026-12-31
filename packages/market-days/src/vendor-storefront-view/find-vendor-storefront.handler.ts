import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { None, Option, Some } from '@market-miam/common';
import { FindVendorStorefront } from './find-vendor-storefront';
import { VendorStorefrontView } from './vendor-storefront-view';
import { VendorStorefrontViews } from './vendor-storefront-views';

@QueryHandler(FindVendorStorefront)
export class FindVendorStorefrontHandler implements IQueryHandler<FindVendorStorefront> {
  constructor(private readonly views: VendorStorefrontViews) {}

  async execute({ vendorId }: FindVendorStorefront): Promise<Option<VendorStorefrontView>> {
    const view = await this.views.findByVendor(vendorId);
    return view ? new Some(view) : new None();
  }
}
