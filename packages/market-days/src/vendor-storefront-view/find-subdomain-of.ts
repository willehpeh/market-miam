import { Query } from '@nestjs/cqrs';

export class FindSubdomainOf extends Query<string | undefined> {
  constructor(public readonly vendorId: string) {
    super();
  }
}
