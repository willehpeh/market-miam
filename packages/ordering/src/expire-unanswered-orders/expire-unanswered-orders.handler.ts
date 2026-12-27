import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock, Instant } from '@market-miam/common';
import { OrderBooks, OrderId, VendorMarketDay } from '../order';
import { UnansweredOrder, UnansweredOrders } from '../unanswered-orders';
import { ExpireUnansweredOrders } from './expire-unanswered-orders';

@CommandHandler(ExpireUnansweredOrders)
export class ExpireUnansweredOrdersHandler implements ICommandHandler<ExpireUnansweredOrders> {
  constructor(
    private readonly unanswered: UnansweredOrders,
    private readonly orderBooks: OrderBooks,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<void> {
    const now = this.clock.now();
    for (const order of await this.unanswered.pastAnswerBy(now)) {
      await this.expire(order, now).catch(() => undefined);
    }
  }

  private async expire({ vendorId, marketId, date, orderId }: UnansweredOrder, now: Instant): Promise<void> {
    const day = VendorMarketDay.from({ vendorId, marketId, date });
    const book = await this.orderBooks.forDay(day);
    book.expire(new OrderId(orderId), now);
    await this.orderBooks.save(book, day.vendorId());
  }
}
