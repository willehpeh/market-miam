import { Query } from '@nestjs/cqrs';

export class FindVatRegimeOfVendor extends Query<string | undefined> {
  constructor(public readonly vendorId: string) {
    super();
  }
}
