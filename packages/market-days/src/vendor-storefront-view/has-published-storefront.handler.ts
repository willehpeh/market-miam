import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { HasPublishedStorefront } from './has-published-storefront';
import { VendorStorefrontViews } from './vendor-storefront-views';

@QueryHandler(HasPublishedStorefront)
export class HasPublishedStorefrontHandler implements IQueryHandler<HasPublishedStorefront> {
  constructor(private readonly views: VendorStorefrontViews) {}

  async execute(query: HasPublishedStorefront): Promise<boolean> {
    return (await this.views.findByVendor(query.vendorId))?.published === true;
  }
}
