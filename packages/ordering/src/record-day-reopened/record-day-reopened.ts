import { Command } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { VendorMarketDay } from '../order';

export class RecordDayReopened extends Command<void> {
  constructor(
    readonly day: VendorMarketDay,
    readonly reopenedAt: Instant,
  ) { super(); }
}
