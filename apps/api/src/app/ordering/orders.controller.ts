import { Controller, Get, HttpCode, HttpStatus, Param, Post, Query, UseFilters, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { CurrentVendor, JwtAuthGuard } from '@market-miam/auth-nestjs';
import type { VerifiedVendor } from '@market-miam/auth';
import { Clock } from '@market-miam/common';
import { CommandGateway, QueryGateway } from '@market-miam/event-sourcing';
import { AcceptOrder, FindTodaysOrders, ListedOrder, RefuseOrder } from '@market-miam/ordering';
import { shapeOf } from '../shape-of.pipe';
import { OrderAlreadyAcceptedFilter } from './order-already-accepted.filter';
import { OrderClosedFilter } from './order-closed.filter';
import { UnknownOrderFilter } from './unknown-order.filter';

const TodaysOrdersQuery = z.object({ market: z.string() });

@Controller('orders')
@UseFilters(UnknownOrderFilter, OrderAlreadyAcceptedFilter, OrderClosedFilter)
export class OrdersController {
  constructor(
    private readonly queries: QueryGateway,
    private readonly commands: CommandGateway,
    private readonly clock: Clock,
  ) {}

  @Get('today')
  @UseGuards(JwtAuthGuard)
  today(
    @CurrentVendor() vendor: VerifiedVendor,
    @Query(shapeOf(TodaysOrdersQuery)) { market }: z.infer<typeof TodaysOrdersQuery>,
  ): Promise<ListedOrder[]> {
    return this.queries.execute(new FindTodaysOrders(vendor.vendorId.value(), market));
  }

  @Post('today/:marketId/:orderId/acceptance')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  accept(
    @CurrentVendor() vendor: VerifiedVendor,
    @Param('marketId') marketId: string,
    @Param('orderId') orderId: string,
  ): Promise<void> {
    return this.commands.execute(new AcceptOrder(vendor.vendorId.value(), marketId, this.clock.todayInParis().value(), orderId));
  }

  @Post('today/:marketId/:orderId/refusal')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  refuse(
    @CurrentVendor() vendor: VerifiedVendor,
    @Param('marketId') marketId: string,
    @Param('orderId') orderId: string,
  ): Promise<void> {
    return this.commands.execute(new RefuseOrder(vendor.vendorId.value(), marketId, this.clock.todayInParis().value(), orderId));
  }
}
