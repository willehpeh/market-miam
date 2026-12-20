import { Query } from '@nestjs/cqrs';

export class HasPublishedStorefront extends Query<boolean> {
  constructor(public readonly vendorId: string) {
    super();
  }
}
