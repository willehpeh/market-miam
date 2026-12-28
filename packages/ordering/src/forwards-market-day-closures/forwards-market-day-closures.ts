import { Command } from '@nestjs/cqrs';
import { Instant, LocalDate, LocalDateTime, LocalTime } from '@market-miam/common';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { MarketDayClosed, MarketDayReopened } from '@market-miam/market-days-published-language';
import { VendorMarketDay } from '../order';
import { RecordDayClosedByHand } from '../record-day-closed-by-hand';
import { RecordDayReopened } from '../record-day-reopened';
import { vendorIdFrom } from '@market-miam/shared-kernel';

type Forwarded = MarketDayClosed | MarketDayReopened;

const RECORDING = {
  MarketDayClosed: RecordDayClosedByHand,
  MarketDayReopened: RecordDayReopened,
};

@CheckpointedProcessor('forwards-market-day-closures')
export class ForwardsMarketDayClosures implements Processor {
  process(event: StoredEvent<Forwarded>): Promise<Command<unknown>[]> {
    return Promise.resolve([new RECORDING[event.type](this.dayOf(event), this.instantOf(event))]);
  }

  eventTypes(): string[] {
    return Object.keys(RECORDING);
  }

  private dayOf(event: StoredEvent<Forwarded>): VendorMarketDay {
    const { marketId, date } = event.payload;
    return VendorMarketDay.from({ vendorId: vendorIdFrom(event), marketId, date });
  }

  private instantOf({ payload: { date, time } }: StoredEvent<Forwarded>): Instant {
    return Instant.fromParis(new LocalDateTime(new LocalDate(date), new LocalTime(time)));
  }
}
