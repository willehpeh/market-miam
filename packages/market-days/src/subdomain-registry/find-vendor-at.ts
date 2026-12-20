import { Query } from '@nestjs/cqrs';

export class FindVendorAt extends Query<string | undefined> {
  constructor(public readonly subdomain: string) {
    super();
  }
}
