import { Injectable } from '@nestjs/common';
import { Email } from '@market-miam/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { FindStall } from '@market-miam/market-days';
import { Stall, Stalls, Subdomain, VendorMarketDay } from '@market-miam/ordering';

@Injectable()
export class MarketDaysStalls implements Stalls {
  constructor(private readonly queries: QueryGateway) {}

  async on(day: VendorMarketDay): Promise<Stall> {
    const { vendorId, marketId } = day.value();
    const stall = await this.queries.execute(new FindStall(vendorId, marketId));
    if (stall === undefined) {
      throw new Error(`No stall for ${day.id()}`);
    }
    const { name, market, subdomain, contactEmail } = stall;
    return new Stall(name, market, new Subdomain(subdomain), contactEmail === undefined ? undefined : new Email(contactEmail));
  }
}
