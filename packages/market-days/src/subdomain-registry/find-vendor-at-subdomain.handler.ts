import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { FindVendorAtSubdomain } from './find-vendor-at-subdomain';
import { SubdomainRegistry } from './subdomain-registry';

@QueryHandler(FindVendorAtSubdomain)
export class FindVendorAtSubdomainHandler implements IQueryHandler<FindVendorAtSubdomain> {
  constructor(private readonly registry: SubdomainRegistry) {}

  execute({ subdomain }: FindVendorAtSubdomain): Promise<string | undefined> {
    return this.registry.vendorFor(subdomain);
  }
}
