import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { MarketScheduleViews } from '../market-schedule-view/market-schedule-views';
import { SubdomainRegistry } from '../subdomain-registry';
import { VendorLegalIdentityViews } from '../vendor-legal-identity-view/vendor-legal-identity-views';
import { VendorStorefrontViews } from '../vendor-storefront-view/vendor-storefront-views';
import { FindStall } from './find-stall';
import { StallView } from './stall-view';

@QueryHandler(FindStall)
export class FindStallHandler implements IQueryHandler<FindStall> {
  constructor(
    private readonly storefronts: VendorStorefrontViews,
    private readonly subdomains: SubdomainRegistry,
    private readonly schedules: MarketScheduleViews,
    private readonly legalIdentities: VendorLegalIdentityViews,
  ) {}

  async execute({ vendorId, marketId }: FindStall): Promise<StallView | undefined> {
    const [storefront, subdomain, { schedules }, identity] = await Promise.all([
      this.storefronts.findByVendor(vendorId),
      this.subdomains.subdomainFor(vendorId),
      this.schedules.forVendor(vendorId),
      this.legalIdentities.findByVendor(vendorId),
    ]);
    const schedule = schedules.find((each) => each.marketId === marketId);
    if (!storefront || !subdomain || !schedule) {
      return undefined;
    }
    return { name: storefront.name, subdomain, market: schedule.market.name, ...(identity && { contactEmail: identity.contactEmail }) };
  }
}
