import { Controller, Get, Param } from '@nestjs/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { FindOrderForCustomer, OrderForCustomer } from '@market-miam/ordering';

@Controller('public/storefront/:subdomain/orders/:marketId/:date/:orderId')
export class CustomerOrderController {
  constructor(private readonly queries: QueryGateway) {}

  @Get()
  find(
    @Param('subdomain') subdomain: string,
    @Param('marketId') marketId: string,
    @Param('date') date: string,
    @Param('orderId') orderId: string,
  ): Promise<OrderForCustomer> {
    return this.queries.execute(new FindOrderForCustomer(subdomain, marketId, date, orderId));
  }
}
