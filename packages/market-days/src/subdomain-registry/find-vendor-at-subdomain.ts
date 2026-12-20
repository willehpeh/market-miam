import { Query } from '@nestjs/cqrs';

export class FindVendorAtSubdomain extends Query<string | undefined> {
  constructor(public readonly subdomain: string) {
    super();
  }
}
