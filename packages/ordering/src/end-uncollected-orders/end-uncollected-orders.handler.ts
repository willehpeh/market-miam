import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { OrderBooks } from '../order';
import { TradingDays } from '../trading-days';
import { UncollectedOrders } from '../uncollected-orders';
import { EndUncollectedOrders } from './end-uncollected-orders';

@CommandHandler(EndUncollectedOrders)
export class EndUncollectedOrdersHandler implements ICommandHandler<EndUncollectedOrders> {
  constructor(
    private readonly uncollected: UncollectedOrders,
    private readonly tradingDays: TradingDays,
    private readonly orderBooks: OrderBooks,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<void> {
    const now = this.clock.now();
    for (const day of await this.uncollected.days()) {
      const book = await this.orderBooks.forDay(day);
      book.end(await this.tradingDays.on(day), now);
      await this.orderBooks.save(book, day.vendorId());
    }
  }
}
