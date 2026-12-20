import { Query } from '@nestjs/cqrs';

export class HasCompleteLegalIdentity extends Query<boolean> {
  constructor(public readonly vendorId: string) {
    super();
  }
}
