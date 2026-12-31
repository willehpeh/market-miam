import { Controller, Get, HttpCode, HttpStatus, NotFoundException, Param, Post, UseFilters, UseInterceptors } from '@nestjs/common';
import { z } from 'zod';
import { CommandGateway, QueryGateway } from '@market-miam/event-sourcing';
import { CancelOrder, FindOrderForCustomer, OrderForCustomer } from '@market-miam/ordering';
import { shapeOf } from '../shape-of.pipe';
import { CustomerOrderAttemptsInterceptor } from './customer-order-attempts.interceptor';
import { NoStorefrontFilter } from './no-storefront.filter';
import { OrderAlreadyAcceptedFilter } from './order-already-accepted.filter';
import { OrderClosedFilter } from './order-closed.filter';
import { TooManyAttemptsFilter } from './too-many-attempts.filter';
import { UnknownOrderFilter } from './unknown-order.filter';

const CustomerOrderPath = z.object({ subdomain: z.string(), marketId: z.string(), date: z.string(), orderId: z.string() });

@Controller('public/storefront/:subdomain/orders/:marketId/:date/:orderId')
@UseFilters(UnknownOrderFilter, OrderAlreadyAcceptedFilter, OrderClosedFilter, NoStorefrontFilter, TooManyAttemptsFilter)
@UseInterceptors(CustomerOrderAttemptsInterceptor)
export class CustomerOrderController {
  constructor(
    private readonly queries: QueryGateway,
    private readonly commands: CommandGateway,
  ) {}

  @Get()
  async find(
    @Param(shapeOf(CustomerOrderPath)) { subdomain, marketId, date, orderId }: z.infer<typeof CustomerOrderPath>,
  ): Promise<OrderForCustomer> {
    const order = await this.queries.execute(new FindOrderForCustomer(subdomain, marketId, date, orderId));
    return order.orElse(() => {
      throw new NotFoundException();
    });
  }

  @Post('cancel')
  @HttpCode(HttpStatus.NO_CONTENT)
  cancel(
    @Param(shapeOf(CustomerOrderPath)) { subdomain, marketId, date, orderId }: z.infer<typeof CustomerOrderPath>,
  ): Promise<void> {
    return this.commands.execute(new CancelOrder(subdomain, marketId, date, orderId));
  }
}
