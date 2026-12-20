import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { SubdomainRegistry } from '../subdomain-registry';
import { FindSubdomainOfVendor } from './find-subdomain-of-vendor';
import { VendorStorefrontViews } from './vendor-storefront-views';

@QueryHandler(FindSubdomainOfVendor)
export class FindSubdomainOfVendorHandler implements IQueryHandler<FindSubdomainOfVendor> {
  constructor(
    private readonly registry: SubdomainRegistry,
    private readonly storefronts: VendorStorefrontViews,
  ) {}

  async execute({ vendorId }: FindSubdomainOfVendor): Promise<string | undefined> {
    return (await this.storefronts.findByVendor(vendorId))?.published ? this.registry.subdomainFor(vendorId) : undefined;
  }
}
