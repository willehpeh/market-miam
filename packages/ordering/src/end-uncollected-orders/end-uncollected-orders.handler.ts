import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock, Instant } from '@market-miam/common';
import { OrderBooks, VendorMarketDay, VendorMarketDaySnapshot } from '../order';
import { TradingDays } from '../trading-days';
import { UncollectedOrders } from '../uncollected-orders';
import { DayNotEnded } from './day-not-ended';
import { EndUncollectedOrders } from './end-uncollected-orders';

@CommandHandler(EndUncollectedOrders)
export class EndUncollectedOrdersHandler implements ICommandHandler<EndUncollectedOrders> {
  constructor(
    private readonly uncollected: UncollectedOrders,
    private readonly tradingDays: TradingDays,
    private readonly orderBooks: OrderBooks,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<DayNotEnded[]> {
    const now = this.clock.now();
    const notEnded: DayNotEnded[] = [];
    for (const day of await this.uncollected.days()) {
      try {
        await this.end(day, now);
      } catch (failure) {
        notEnded.push({ day, failure });
      }
    }
    return notEnded;
  }

  private async end(snapshot: VendorMarketDaySnapshot, now: Instant): Promise<void> {
    const day = VendorMarketDay.from(snapshot);
    const book = await this.orderBooks.forDay(day);
    book.end(await this.tradingDays.on(day), now);
    await this.orderBooks.save(book, day.vendorId());
  }
}
