import { Controller, Get, Param, UseFilters } from '@nestjs/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { CanTakePayments } from '@market-miam/ordering';
import { NoStorefrontFilter } from './no-storefront.filter';

@Controller('public/storefront')
@UseFilters(NoStorefrontFilter)
export class StorefrontOrderingController {
  constructor(private readonly queries: QueryGateway) {}

  @Get(':subdomain/ordering')
  async ordering(@Param('subdomain') subdomain: string): Promise<{ canTakePayments: boolean }> {
    return { canTakePayments: await this.queries.execute(new CanTakePayments(subdomain)) };
  }
}
