import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { FindSubdomainOfVendor } from './find-subdomain-of-vendor';
import { SubdomainRegistry } from './subdomain-registry';

@QueryHandler(FindSubdomainOfVendor)
export class FindSubdomainOfVendorHandler implements IQueryHandler<FindSubdomainOfVendor> {
  constructor(private readonly registry: SubdomainRegistry) {}

  execute({ vendorId }: FindSubdomainOfVendor): Promise<string | undefined> {
    return this.registry.subdomainFor(vendorId);
  }
}
