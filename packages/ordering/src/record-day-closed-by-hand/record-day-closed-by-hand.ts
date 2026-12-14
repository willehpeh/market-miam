import { Command } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { VendorMarketDay } from '../order';

export class RecordDayClosedByHand extends Command<void> {
  constructor(
    readonly day: VendorMarketDay,
    readonly closedAt: Instant,
  ) { super(); }
}
