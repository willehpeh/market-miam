import { Command } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { SoldOut, VendorMarketDay } from '../order';

export class RefuseOrdersForSoldOutDish extends Command<void> {
  constructor(
    readonly day: VendorMarketDay,
    readonly soldOut: SoldOut,
    readonly soldOutAt: Instant,
  ) { super(); }
}
