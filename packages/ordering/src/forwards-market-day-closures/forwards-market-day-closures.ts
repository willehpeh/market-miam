import { Instant, LocalDate, LocalDateTime, LocalTime } from '@market-miam/common';
import { CheckpointedProcessor, CommandGateway, EventHandlers, UnconvertedProcessor, StoredEvent } from '@market-miam/event-sourcing';
import { MarketDayClosed, MarketDayReopened } from '@market-miam/market-days-published-language';
import { VendorMarketDay } from '../order';
import { RecordDayClosedByHand } from '../record-day-closed-by-hand';
import { RecordDayReopened } from '../record-day-reopened';
import { vendorIdFrom } from '@market-miam/shared-kernel';

@CheckpointedProcessor('forwards-market-day-closures')
export class ForwardsMarketDayClosures implements UnconvertedProcessor {
  private readonly handlers = new EventHandlers<MarketDayClosed | MarketDayReopened>({
    MarketDayClosed: (event) =>
      this.commands.execute(new RecordDayClosedByHand(this.dayOf(event), this.instantOf(event))),
    MarketDayReopened: (event) =>
      this.commands.execute(new RecordDayReopened(this.dayOf(event), this.instantOf(event))),
  });

  constructor(private readonly commands: CommandGateway) {}

  handle(event: StoredEvent): Promise<void> {
    return this.handlers.handle(event);
  }

  eventTypes(): string[] {
    return this.handlers.eventTypes();
  }

  private dayOf(event: StoredEvent<MarketDayClosed | MarketDayReopened>): VendorMarketDay {
    const { marketId, date } = event.payload;
    return VendorMarketDay.from({ vendorId: vendorIdFrom(event), marketId, date });
  }

  private instantOf({ payload: { date, time } }: StoredEvent<MarketDayClosed | MarketDayReopened>): Instant {
    return Instant.fromParis(new LocalDateTime(new LocalDate(date), new LocalTime(time)));
  }
}
