import { Query } from '@nestjs/cqrs';
import { StallView } from './stall-view';

export class FindStall extends Query<StallView | undefined> {
  constructor(
    public readonly vendorId: string,
    public readonly marketId: string,
  ) {
    super();
  }
}
