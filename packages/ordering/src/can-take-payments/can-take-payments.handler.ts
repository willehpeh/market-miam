import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { MerchantViews } from '../merchant-view';
import { PublishedStorefronts, StorefrontNotPublishedError } from '../published-storefronts';
import { CanTakePayments } from './can-take-payments';

@QueryHandler(CanTakePayments)
export class CanTakePaymentsHandler implements IQueryHandler<CanTakePayments> {
  constructor(
    private readonly storefronts: PublishedStorefronts,
    private readonly views: MerchantViews,
  ) {}

  async execute({ subdomain }: CanTakePayments): Promise<boolean> {
    const vendor = await this.storefronts.vendorAt(subdomain);
    if (!vendor) {
      throw new StorefrontNotPublishedError();
    }
    const view = await this.views.findByVendor(vendor.value());
    return view?.canTakePayments ?? false;
  }
}
