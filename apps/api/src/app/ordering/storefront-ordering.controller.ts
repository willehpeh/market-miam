import { Controller, Get, Param, Query, UseFilters } from '@nestjs/common';
import { z } from 'zod';
import { QueryGateway } from '@market-miam/event-sourcing';
import { CanTakePayments, FindOnlineOrdersPauseAtStorefront, OnlineOrdersPauseView } from '@market-miam/ordering';
import { shapeOf } from '../shape-of.pipe';
import { NoStorefrontFilter } from './no-storefront.filter';

const OrderingQuery = z.object({ market: z.string().optional() });

type StorefrontOrdering = { canTakePayments: boolean; pause?: OnlineOrdersPauseView };

@Controller('public/storefront')
@UseFilters(NoStorefrontFilter)
export class StorefrontOrderingController {
  constructor(private readonly queries: QueryGateway) {}

  @Get(':subdomain/ordering')
  async ordering(
    @Param('subdomain') subdomain: string,
    @Query(shapeOf(OrderingQuery)) { market }: z.infer<typeof OrderingQuery>,
  ): Promise<StorefrontOrdering> {
    const canTakePayments = await this.queries.execute(new CanTakePayments(subdomain));
    if (market === undefined) {
      return { canTakePayments };
    }
    return { canTakePayments, pause: await this.queries.execute(new FindOnlineOrdersPauseAtStorefront(subdomain, market)) };
  }
}
