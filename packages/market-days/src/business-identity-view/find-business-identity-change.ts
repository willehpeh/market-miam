import { Query } from '@nestjs/cqrs';

export class FindBusinessIdentityChange extends Query<string | null | undefined> {
  constructor(public readonly vendorId: string) {
    super();
  }
}
