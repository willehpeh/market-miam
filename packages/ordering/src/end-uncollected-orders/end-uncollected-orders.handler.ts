import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock, Instant } from '@market-miam/common';
import { OrderBooks, VendorMarketDay } from '../order';
import { TradingDays } from '../trading-days';
import { UncollectedOrders } from '../uncollected-orders';
import { DayLeftUnended } from './day-left-unended';
import { EndUncollectedOrders } from './end-uncollected-orders';

@CommandHandler(EndUncollectedOrders)
export class EndUncollectedOrdersHandler implements ICommandHandler<EndUncollectedOrders> {
  constructor(
    private readonly uncollected: UncollectedOrders,
    private readonly tradingDays: TradingDays,
    private readonly orderBooks: OrderBooks,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<DayLeftUnended[]> {
    const now = this.clock.now();
    const leftUnended: DayLeftUnended[] = [];
    for (const day of await this.uncollected.days()) {
      try {
        await this.end(day, now);
      } catch (failure) {
        leftUnended.push({ day: day.value(), failure });
      }
    }
    return leftUnended;
  }

  private async end(day: VendorMarketDay, now: Instant): Promise<void> {
    const book = await this.orderBooks.forDay(day);
    book.end(await this.tradingDays.on(day), now);
    await this.orderBooks.save(book, day.vendorId());
  }
}
