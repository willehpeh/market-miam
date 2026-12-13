import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { SubdomainRegistry } from '../subdomain-registry';
import { FindSubdomainOf } from './find-subdomain-of';
import { VendorStorefrontViews } from './vendor-storefront-views';

@QueryHandler(FindSubdomainOf)
export class FindSubdomainOfHandler implements IQueryHandler<FindSubdomainOf> {
  constructor(
    private readonly registry: SubdomainRegistry,
    private readonly storefronts: VendorStorefrontViews,
  ) {}

  async execute({ vendorId }: FindSubdomainOf): Promise<string | undefined> {
    return this.registry.subdomainFor(vendorId);
  }
}
