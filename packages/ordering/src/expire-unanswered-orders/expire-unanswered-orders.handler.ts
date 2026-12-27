import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock, Instant } from '@market-miam/common';
import { OrderBooks, OrderId, VendorMarketDay } from '../order';
import { UnansweredOrders } from '../unanswered-orders';
import { ExpireUnansweredOrders } from './expire-unanswered-orders';
import { OrderNotExpired } from './order-not-expired';

@CommandHandler(ExpireUnansweredOrders)
export class ExpireUnansweredOrdersHandler implements ICommandHandler<ExpireUnansweredOrders> {
  constructor(
    private readonly unanswered: UnansweredOrders,
    private readonly orderBooks: OrderBooks,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<OrderNotExpired[]> {
    const now = this.clock.now();
    const notExpired: OrderNotExpired[] = [];
    for (const { vendorId, marketId, date, orderId } of await this.unanswered.pastAnswerBy(now)) {
      const day = VendorMarketDay.from({ vendorId, marketId, date });
      const order = new OrderId(orderId);
      try {
        await this.expire(order, day, now);
      } catch (failure) {
        notExpired.push({ day, orderId: order, failure });
      }
    }
    return notExpired;
  }

  private async expire(orderId: OrderId, day: VendorMarketDay, now: Instant): Promise<void> {
    const book = await this.orderBooks.forDay(day);
    book.expire(orderId, now);
    await this.orderBooks.save(book, day.vendorId());
  }
}
