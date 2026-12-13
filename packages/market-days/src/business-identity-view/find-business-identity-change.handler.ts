import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { FindBusinessIdentityChange } from './find-business-identity-change';
import { BusinessIdentityViews } from './business-identity-views';

@QueryHandler(FindBusinessIdentityChange)
export class FindBusinessIdentityChangeHandler implements IQueryHandler<FindBusinessIdentityChange> {
  constructor(private readonly views: BusinessIdentityViews) {}

  async execute(query: FindBusinessIdentityChange): Promise<string | null | undefined> {
    return (await this.views.findByVendor(query.vendorId))?.changedAt;
  }
}
