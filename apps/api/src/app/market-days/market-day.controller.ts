import { Body, Controller, Get, HttpCode, HttpStatus, NotFoundException, Param, Post, Put, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { CurrentVendor, JwtAuthGuard } from '@market-miam/auth-nestjs';
import type { VerifiedVendor } from '@market-miam/auth';
import { CommandGateway, QueryGateway } from '@market-miam/event-sourcing';
import {
  CloseMarketDay,
  FindMarketDay,
  FindUnratedMarketDays,
  FindUpcomingMarketDays,
  MarketDayOccurrence,
  MarkItemAsAvailable,
  MarkItemAsSoldOut,
  MarkVariantAsAvailable,
  MarkVariantAsSoldOut,
  PauseOnlineOrders,
  RecordBilan,
  ReopenMarketDay,
  ResumeOnlineOrders,
  SetMarketDayMenu,
  UnratedMarketDaysView,
  UpcomingMarketDaysView
} from '@market-miam/market-days';
import { shapeOf } from '../shape-of.pipe';

const MenuBody = z.object({ itemIds: z.array(z.string()) });
const AvailabilityBody = z.object({ soldOut: z.boolean() });
const ClosedBody = z.object({ closed: z.boolean() });
const PauseBody = z.object({ minutes: z.number().optional() });
// The three levels the event carries, gated at the edge (ADR 0046) so an unknown word is a
// 400 rather than a value the read model would have to learn to ignore.
const BilanBody = z.object({
  outcomes: z.record(z.string(), z.enum(['sold_out', 'did_well', 'did_not_do_well'])),
});

// Market days are derived from the schedule, but what this returns is days and their
// menus, not schedules — so they get their own resource rather than hanging off
// /market-schedules, where writing a day's menu would have had nowhere natural to sit.
@Controller('market-days')
export class MarketDayController {
  constructor(
    private readonly commands: CommandGateway,
    private readonly queries: QueryGateway,
  ) {}

  @Get('upcoming')
  @UseGuards(JwtAuthGuard)
  upcoming(@CurrentVendor() vendor: VerifiedVendor): Promise<UpcomingMarketDaysView> {
    return this.queries.execute(new FindUpcomingMarketDays(vendor.vendorId.value()));
  }

  // The one backward-looking read: the upcoming list looks forward and drops a day at
  // endTime, so a market finished this afternoon is in nothing the vendor's app reads
  // (decision 65). A literal segment, and it must stay above :marketId/:date — which it
  // could never shadow, being one segment where that is two, but the order says so anyway.
  @Get('unrated')
  @UseGuards(JwtAuthGuard)
  unrated(@CurrentVendor() vendor: VerifiedVendor): Promise<UnratedMarketDaysView> {
    return this.queries.execute(new FindUnratedMarketDays(vendor.vendorId.value()));
  }

  // Addressed by market and date rather than read out of the upcoming list: a closed day
  // stays the vendor's to look at, and the list only ever looks forward.
  @Get(':marketId/:date')
  @UseGuards(JwtAuthGuard)
  async marketDay(
    @CurrentVendor() vendor: VerifiedVendor,
    @Param('marketId') marketId: string,
    @Param('date') date: string,
  ): Promise<MarketDayOccurrence> {
    const day = await this.queries.execute(new FindMarketDay(vendor.vendorId.value(), marketId, date));
    if (!day) {
      throw new NotFoundException();
    }
    return day;
  }

  // The whole set every time — the menu is a set, so clearing a day is an empty itemIds
  // rather than a DELETE. Which days exist is the schedule's business, not this route's:
  // a menu for a market the vendor never attends is stored and simply never surfaces.
  @Put(':marketId/:date/menu')
  @UseGuards(JwtAuthGuard)
  async setMenu(
    @CurrentVendor() vendor: VerifiedVendor,
    @Param('marketId') marketId: string,
    @Param('date') date: string,
    @Body(shapeOf(MenuBody)) body: z.infer<typeof MenuBody>,
  ): Promise<void> {
    await this.commands.execute(
      new SetMarketDayMenu({ vendorId: vendor.vendorId.value(), itemIds: body.itemIds, marketId, date }),
    );
  }

  // The availability pair's shape, for the same reasons: a vendor packing up on market
  // signal retries, and both directions of one flag read better as one route than as a
  // POST and a DELETE that would say *delete the market day* (decision 44).
  @Put(':marketId/:date/closed')
  @UseGuards(JwtAuthGuard)
  async setClosed(
    @CurrentVendor() vendor: VerifiedVendor,
    @Param('marketId') marketId: string,
    @Param('date') date: string,
    @Body(shapeOf(ClosedBody)) body: z.infer<typeof ClosedBody>,
  ): Promise<void> {
    const vendorId = vendor.vendorId.value();
    await this.commands.execute(body.closed
      ? new CloseMarketDay(vendorId, marketId, date)
      : new ReopenMarketDay(vendorId, marketId, date));
  }

  @Post(':marketId/:date/pause')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async pause(
    @CurrentVendor() vendor: VerifiedVendor,
    @Param('marketId') marketId: string,
    @Param('date') date: string,
    @Body(shapeOf(PauseBody)) body: z.infer<typeof PauseBody>,
  ): Promise<void> {
    await this.commands.execute(new PauseOnlineOrders(vendor.vendorId.value(), marketId, date, body.minutes));
  }

  @Post(':marketId/:date/resume')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async resume(
    @CurrentVendor() vendor: VerifiedVendor,
    @Param('marketId') marketId: string,
    @Param('date') date: string,
  ): Promise<void> {
    await this.commands.execute(new ResumeOnlineOrders(vendor.vendorId.value(), marketId, date));
  }

  // One idempotent route behind both commands — a phone retrying on market wifi must be
  // safe, and re-stating the current state is a domain no-op (decisions 19 and 36), so
  // this breaks the one-route-one-command style knowingly.
  @Put(':marketId/:date/items/:itemId/availability')
  @UseGuards(JwtAuthGuard)
  async changeDishAvailability(
    @CurrentVendor() vendor: VerifiedVendor,
    @Param('marketId') marketId: string,
    @Param('date') date: string,
    @Param('itemId') itemId: string,
    @Body(shapeOf(AvailabilityBody)) body: z.infer<typeof AvailabilityBody>,
  ): Promise<void> {
    const vendorId = vendor.vendorId.value();
    await this.commands.execute(body.soldOut
      ? new MarkItemAsSoldOut(vendorId, itemId, marketId, date)
      : new MarkItemAsAvailable(vendorId, itemId, marketId, date));
  }

  @Put(':marketId/:date/items/:itemId/variants/:variantId/availability')
  @UseGuards(JwtAuthGuard)
  async changeVariantAvailability(
    @CurrentVendor() vendor: VerifiedVendor,
    @Param('marketId') marketId: string,
    @Param('date') date: string,
    @Param('itemId') itemId: string,
    @Param('variantId') variantId: string,
    @Body(shapeOf(AvailabilityBody)) body: z.infer<typeof AvailabilityBody>,
  ): Promise<void> {
    const vendorId = vendor.vendorId.value();
    await this.commands.execute(body.soldOut
      ? new MarkVariantAsSoldOut(vendorId, itemId, variantId, marketId, date)
      : new MarkVariantAsAvailable(vendorId, itemId, variantId, marketId, date));
  }

  // The whole reckoning in one body — setMenu's shape rather than the availability pair's
  // (decisions 72, 73). A bilan is bookkeeping in one sitting, so it submits once, fails
  // once, and an unchanged re-submit is a domain no-op like an unchanged menu.
  @Put(':marketId/:date/bilan')
  @UseGuards(JwtAuthGuard)
  async recordBilan(
    @CurrentVendor() vendor: VerifiedVendor,
    @Param('marketId') marketId: string,
    @Param('date') date: string,
    @Body(shapeOf(BilanBody)) body: z.infer<typeof BilanBody>,
  ): Promise<void> {
    await this.commands.execute(
      new RecordBilan(vendor.vendorId.value(), marketId, date, body.outcomes),
    );
  }
}
