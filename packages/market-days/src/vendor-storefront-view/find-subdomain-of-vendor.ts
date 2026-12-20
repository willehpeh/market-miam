import { Query } from '@nestjs/cqrs';

export class FindSubdomainOfVendor extends Query<string | undefined> {
  constructor(public readonly vendorId: string) {
    super();
  }
}
