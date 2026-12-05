import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { CurrentVendor, JwtAuthGuard } from '@market-miam/auth-nestjs';
import type { VerifiedVendor } from '@market-miam/auth';
import { QueryGateway } from '@market-miam/event-sourcing';
import { FindTodaysOrders, ListedOrder } from '@market-miam/ordering';

@Controller('orders')
export class OrdersController {
  constructor(private readonly queries: QueryGateway) {}

  @Get('today')
  @UseGuards(JwtAuthGuard)
  today(@CurrentVendor() vendor: VerifiedVendor, @Query('market') marketId: string): Promise<ListedOrder[]> {
    return this.queries.execute(new FindTodaysOrders(vendor.vendorId.value(), marketId));
  }
}
