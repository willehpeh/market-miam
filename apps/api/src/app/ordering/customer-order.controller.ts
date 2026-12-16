import { Controller, Get, HttpCode, HttpStatus, Param, Post, UseFilters, UseInterceptors } from '@nestjs/common';
import { CommandGateway, QueryGateway } from '@market-miam/event-sourcing';
import { CancelOrder, FindOrderForCustomer, OrderForCustomer } from '@market-miam/ordering';
import { CustomerOrderAttemptsInterceptor } from './customer-order-attempts.interceptor';
import { NoStorefrontFilter } from './no-storefront.filter';
import { OrderAlreadyAcceptedFilter } from './order-already-accepted.filter';
import { OrderClosedFilter } from './order-closed.filter';
import { TooManyCheckoutAttemptsFilter } from './too-many-checkout-attempts.filter';
import { UnknownOrderFilter } from './unknown-order.filter';

@Controller('public/storefront/:subdomain/orders/:marketId/:date/:orderId')
@UseFilters(UnknownOrderFilter, OrderAlreadyAcceptedFilter, OrderClosedFilter, NoStorefrontFilter, TooManyCheckoutAttemptsFilter)
@UseInterceptors(CustomerOrderAttemptsInterceptor)
export class CustomerOrderController {
  constructor(
    private readonly queries: QueryGateway,
    private readonly commands: CommandGateway,
  ) {}

  @Get()
  find(
    @Param('subdomain') subdomain: string,
    @Param('marketId') marketId: string,
    @Param('date') date: string,
    @Param('orderId') orderId: string,
  ): Promise<OrderForCustomer> {
    return this.queries.execute(new FindOrderForCustomer(subdomain, marketId, date, orderId));
  }

  @Post('cancellation')
  @HttpCode(HttpStatus.NO_CONTENT)
  cancel(
    @Param('subdomain') subdomain: string,
    @Param('marketId') marketId: string,
    @Param('date') date: string,
    @Param('orderId') orderId: string,
  ): Promise<void> {
    return this.commands.execute(new CancelOrder(subdomain, marketId, date, orderId));
  }
}
