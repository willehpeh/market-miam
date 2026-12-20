import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { Clock } from '@market-miam/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { CustomerStorefront, FindCustomerStorefront } from '@market-miam/market-days';
import { FindLegalNotice, FindVendorAtSubdomain, LegalNotice } from '@market-miam/vendors';
import { FindOnlineOrdersPauseForCustomer, OnlineOrdersPauseView } from '@market-miam/ordering';

type PublishedStorefront = Extract<CustomerStorefront, { status: 'published' }>;
type MarketWithItsPause = PublishedStorefront['upcomingMarkets'][number] & { pause?: OnlineOrdersPauseView };
type StorefrontWithPauses =
  | Exclude<CustomerStorefront, PublishedStorefront>
  | (Omit<PublishedStorefront, 'upcomingMarkets'> & { upcomingMarkets: MarketWithItsPause[]; editeur: LegalNotice | null });

@Controller('public/storefront')
export class PublicStorefrontController {
  constructor(
    private readonly queries: QueryGateway,
    private readonly clock: Clock,
  ) {}

  @Get(':subdomain')
  async view(@Param('subdomain') subdomain: string): Promise<StorefrontWithPauses> {
    const vendorId = await this.queries.execute(new FindVendorAtSubdomain(subdomain));
    if (!vendorId) throw new NotFoundException();
    const storefront = await this.queries.execute(new FindCustomerStorefront(vendorId));
    if (storefront.status !== 'published') {
      return storefront;
    }
    const today = this.clock.todayInParis().value();
    const upcomingMarkets = await Promise.all(
      storefront.upcomingMarkets.map(async (market): Promise<MarketWithItsPause> => ({
        ...market,
        pause: market.date === today ? await this.queries.execute(new FindOnlineOrdersPauseForCustomer(subdomain, market.marketId)) : undefined,
      })),
    );
    const editeur = (await this.queries.execute(new FindLegalNotice(vendorId))) ?? null;
    return { ...storefront, upcomingMarkets, editeur };
  }
}
