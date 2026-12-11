import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { MerchantViews } from './merchant-views';
import { PublishedStorefronts, Subdomain } from '../published-storefronts';
import { CanTakePayments } from './can-take-payments';

@QueryHandler(CanTakePayments)
export class CanTakePaymentsHandler implements IQueryHandler<CanTakePayments> {
  constructor(
    private readonly storefronts: PublishedStorefronts,
    private readonly views: MerchantViews,
  ) {}

  async execute({ subdomain }: CanTakePayments): Promise<boolean> {
    const vendor = await this.storefronts.vendorPublishingAt(new Subdomain(subdomain));
    const view = await this.views.findByVendor(vendor.value());
    return view?.canTakePayments ?? false;
  }
}
