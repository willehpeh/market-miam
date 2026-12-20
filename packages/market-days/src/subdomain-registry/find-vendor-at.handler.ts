import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { FindVendorAt } from './find-vendor-at';
import { SubdomainRegistry } from './subdomain-registry';

@QueryHandler(FindVendorAt)
export class FindVendorAtHandler implements IQueryHandler<FindVendorAt> {
  constructor(private readonly registry: SubdomainRegistry) {}

  execute({ subdomain }: FindVendorAt): Promise<string | undefined> {
    return this.registry.vendorFor(subdomain);
  }
}
