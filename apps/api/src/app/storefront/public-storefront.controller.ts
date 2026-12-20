import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { Clock } from '@market-miam/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { CustomerStorefront, FindCustomerStorefront } from '@market-miam/market-days';
import { FindOnlineOrdersPauseAtStorefront, OnlineOrdersPauseView } from '@market-miam/ordering';

type PublishedStorefront = Extract<CustomerStorefront, { status: 'published' }>;
type MarketWithItsPause = Omit<PublishedStorefront['upcomingMarkets'][number], 'pause'> & { pause?: OnlineOrdersPauseView };
type StorefrontWithPauses =
  | Exclude<CustomerStorefront, PublishedStorefront>
  | (Omit<PublishedStorefront, 'upcomingMarkets'> & { upcomingMarkets: MarketWithItsPause[] });

@Controller('public/storefront')
export class PublicStorefrontController {
  constructor(
    private readonly queries: QueryGateway,
    private readonly clock: Clock,
  ) {}

  @Get(':subdomain')
  async view(@Param('subdomain') subdomain: string): Promise<StorefrontWithPauses> {
    const storefront = await this.queries.execute(new FindCustomerStorefront(subdomain));
    if (!storefront) throw new NotFoundException();
    if (storefront.status !== 'published') {
      return storefront;
    }
    const today = this.clock.todayInParis().value();
    const upcomingMarkets = await Promise.all(
      storefront.upcomingMarkets.map(async (market): Promise<MarketWithItsPause> => ({
        ...market,
        pause: market.date === today ? await this.queries.execute(new FindOnlineOrdersPauseAtStorefront(subdomain, market.marketId)) : undefined,
      })),
    );
    return { ...storefront, upcomingMarkets };
  }
}
