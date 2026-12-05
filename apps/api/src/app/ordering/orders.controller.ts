import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { CurrentVendor, JwtAuthGuard } from '@market-miam/auth-nestjs';
import type { VerifiedVendor } from '@market-miam/auth';
import { QueryGateway } from '@market-miam/event-sourcing';
import { FindTodaysOrders, ListedOrder } from '@market-miam/ordering';
import { shapeOf } from '../shape-of.pipe';

const TodaysOrdersQuery = z.object({ market: z.string() });

@Controller('orders')
export class OrdersController {
  constructor(private readonly queries: QueryGateway) {}

  @Get('today')
  @UseGuards(JwtAuthGuard)
  today(
    @CurrentVendor() vendor: VerifiedVendor,
    @Query(shapeOf(TodaysOrdersQuery)) { market }: z.infer<typeof TodaysOrdersQuery>,
  ): Promise<ListedOrder[]> {
    return this.queries.execute(new FindTodaysOrders(vendor.vendorId.value(), market));
  }
}
