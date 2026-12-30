import { Command } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { DishId, VendorMarketDay } from '../order';

export class RefuseOrdersForSoldOutDish extends Command<void> {
  constructor(
    readonly day: VendorMarketDay,
    readonly dish: DishId,
    readonly soldOutAt: Instant,
  ) { super(); }
}
