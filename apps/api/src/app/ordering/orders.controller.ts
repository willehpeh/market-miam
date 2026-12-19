import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, UseFilters, UseGuards, UseInterceptors } from '@nestjs/common';
import { z } from 'zod';
import { CurrentVendor, JwtAuthGuard } from '@market-miam/auth-nestjs';
import type { VerifiedVendor } from '@market-miam/auth';
import { Clock } from '@market-miam/common';
import { CommandGateway, QueryGateway } from '@market-miam/event-sourcing';
import {
  AcceptOrder,
  CodeEntry,
  EnterCode,
  FindOnlineOrdersPause,
  FindTodaysOrders,
  HandOverWithoutCode,
  ListedOrder,
  OnlineOrdersPauseView,
  PauseForMinutes,
  PauseOnlineOrders,
  PauseUntilResumed,
  RefuseOrder,
  ResumeOnlineOrders,
} from '@market-miam/ordering';
import { ConflictRetries } from '../event-sourcing/conflict-retries';
import { shapeOf } from '../shape-of.pipe';
import { OrderAlreadyAcceptedFilter } from './order-already-accepted.filter';
import { OrderClosedFilter } from './order-closed.filter';
import { OrderNotPaidFilter } from './order-not-paid.filter';
import { UnknownOrderFilter } from './unknown-order.filter';
import { CodeEntryAttemptsInterceptor } from './code-entry-attempts.interceptor';
import { TooManyAttemptsFilter } from './too-many-attempts.filter';

const TodaysOrdersQuery = z.object({ market: z.string() });

const CodeEntryRequest = z.object({ code: z.string() });

const PauseRequest = z.object({ minutes: z.number().optional() });

@Controller('orders')
@UseFilters(UnknownOrderFilter, OrderAlreadyAcceptedFilter, OrderClosedFilter, OrderNotPaidFilter, TooManyAttemptsFilter)
export class OrdersController {
  constructor(
    private readonly queries: QueryGateway,
    private readonly commands: CommandGateway,
    private readonly clock: Clock,
    private readonly conflicts: ConflictRetries,
  ) {}

  @Get('today')
  @UseGuards(JwtAuthGuard)
  today(
    @CurrentVendor() vendor: VerifiedVendor,
    @Query(shapeOf(TodaysOrdersQuery)) { market }: z.infer<typeof TodaysOrdersQuery>,
  ): Promise<ListedOrder[]> {
    return this.queries.execute(new FindTodaysOrders(vendor.vendorId.value(), market));
  }

  @Post('today/:marketId/pause')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  pause(
    @CurrentVendor() vendor: VerifiedVendor,
    @Param('marketId') marketId: string,
    @Body(shapeOf(PauseRequest)) { minutes }: z.infer<typeof PauseRequest>,
  ): Promise<void> {
    return this.commands.execute(
      new PauseOnlineOrders(vendor.vendorId.value(), marketId, this.clock.todayInParis().value(), minutes === undefined ? new PauseUntilResumed() : new PauseForMinutes(minutes)),
    );
  }

  @Post('today/:marketId/resume')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  resume(@CurrentVendor() vendor: VerifiedVendor, @Param('marketId') marketId: string): Promise<void> {
    return this.commands.execute(new ResumeOnlineOrders(vendor.vendorId.value(), marketId, this.clock.todayInParis().value()));
  }

  @Get('today/:marketId/pause')
  @UseGuards(JwtAuthGuard)
  onlineOrdersPause(@CurrentVendor() vendor: VerifiedVendor, @Param('marketId') marketId: string): Promise<OnlineOrdersPauseView> {
    return this.queries.execute(new FindOnlineOrdersPause(vendor.vendorId.value(), marketId, this.clock.todayInParis().value()));
  }

  @Post('today/:marketId/:orderId/accept')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  accept(
    @CurrentVendor() vendor: VerifiedVendor,
    @Param('marketId') marketId: string,
    @Param('orderId') orderId: string,
  ): Promise<void> {
    return this.conflicts.run(() =>
      this.commands.execute(new AcceptOrder(vendor.vendorId.value(), marketId, this.clock.todayInParis().value(), orderId)),
    );
  }

  @Post('today/:marketId/:orderId/refuse')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  refuse(
    @CurrentVendor() vendor: VerifiedVendor,
    @Param('marketId') marketId: string,
    @Param('orderId') orderId: string,
  ): Promise<void> {
    return this.conflicts.run(() =>
      this.commands.execute(new RefuseOrder(vendor.vendorId.value(), marketId, this.clock.todayInParis().value(), orderId)),
    );
  }

  @Post('today/:marketId/enter-code')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(CodeEntryAttemptsInterceptor)
  @HttpCode(HttpStatus.OK)
  enterCode(
    @CurrentVendor() vendor: VerifiedVendor,
    @Param('marketId') marketId: string,
    @Body(shapeOf(CodeEntryRequest)) { code }: z.infer<typeof CodeEntryRequest>,
  ): Promise<CodeEntry> {
    return this.commands.execute(new EnterCode(vendor.vendorId.value(), marketId, this.clock.todayInParis().value(), code));
  }

  @Post('today/:marketId/:orderId/hand-over-without-code')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  handOverWithoutCode(
    @CurrentVendor() vendor: VerifiedVendor,
    @Param('marketId') marketId: string,
    @Param('orderId') orderId: string,
  ): Promise<void> {
    return this.commands.execute(new HandOverWithoutCode(vendor.vendorId.value(), marketId, this.clock.todayInParis().value(), orderId));
  }
}
