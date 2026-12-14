import { Instant, LocalDate, LocalDateTime, LocalTime } from '@market-miam/common';
import { CheckpointedProcessor, CommandGateway, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { MarketDayClosed } from '@market-miam/market-days';
import { RecordDayClosedByHand, VendorMarketDay } from '@market-miam/ordering';
import { vendorIdFrom } from '@market-miam/shared-kernel';

@CheckpointedProcessor('forwards-market-day-closures')
export class ForwardsMarketDayClosures implements Processor {
  constructor(private readonly commands: CommandGateway) {}

  async handle(event: StoredEvent<MarketDayClosed>): Promise<void> {
    const { marketId, date, time } = event.payload;
    await this.commands.execute(new RecordDayClosedByHand(
      VendorMarketDay.from({ vendorId: vendorIdFrom(event), marketId, date }),
      Instant.fromParis(new LocalDateTime(new LocalDate(date), new LocalTime(time))),
    ));
  }

  eventTypes(): string[] {
    return ['MarketDayClosed'];
  }
}
