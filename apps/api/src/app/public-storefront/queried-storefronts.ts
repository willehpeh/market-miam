import { Injectable } from '@nestjs/common';
import { Clock, None, Option, Some } from '@market-miam/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { FindCustomerStorefront } from '@market-miam/market-days';
import { FindLegalNotice, FindVendorAtSubdomain } from '@market-miam/vendors';
import { FindOnlineOrdersPauseForCustomer } from '@market-miam/ordering';
import { MarketWithItsPause, StorefrontAnswer, Storefronts } from './storefronts';

@Injectable()
export class QueriedStorefronts implements Storefronts {
  constructor(
    private readonly queries: QueryGateway,
    private readonly clock: Clock,
  ) {}

  async at(subdomain: string): Promise<Option<StorefrontAnswer>> {
    const vendorId = await this.queries.execute(new FindVendorAtSubdomain(subdomain));
    if (!vendorId) {
      return new None();
    }
    const storefront = await this.queries.execute(new FindCustomerStorefront(vendorId));
    if (storefront.status !== 'published') {
      return new Some(storefront);
    }
    const today = this.clock.todayInParis().value();
    const upcomingMarkets = await Promise.all(
      storefront.upcomingMarkets.map(async (market): Promise<MarketWithItsPause> => ({
        ...market,
        pause: market.date === today ? await this.queries.execute(new FindOnlineOrdersPauseForCustomer(subdomain, market.marketId)) : undefined,
      })),
    );
    const editeur = (await this.queries.execute(new FindLegalNotice(vendorId))) ?? null;
    return new Some({ ...storefront, upcomingMarkets, editeur });
  }
}
