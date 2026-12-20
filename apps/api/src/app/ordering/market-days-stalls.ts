import { Injectable } from '@nestjs/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { FindStall } from '@market-miam/market-days';
import { FindSubdomainOfVendor, FindVendorLegalIdentity } from '@market-miam/vendors';
import { Stall, Stalls, VendorMarketDay } from '@market-miam/ordering';

@Injectable()
export class MarketDaysStalls implements Stalls {
  constructor(private readonly queries: QueryGateway) {}

  async on(day: VendorMarketDay): Promise<Stall> {
    const { vendorId, marketId } = day.value();
    const [stall, subdomain, identity] = await Promise.all([
      this.queries.execute(new FindStall(vendorId, marketId)),
      this.queries.execute(new FindSubdomainOfVendor(vendorId)),
      this.queries.execute(new FindVendorLegalIdentity(vendorId)),
    ]);
    if (stall === undefined || subdomain === undefined) {
      throw new Error(`No stall for ${day.id()}`);
    }
    return Stall.from({ ...stall, subdomain, replyTo: identity?.contactEmail });
  }
}
