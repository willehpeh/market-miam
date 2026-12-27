import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock, Instant } from '@market-miam/common';
import { OrderBooks, OrderId, VendorMarketDay } from '../order';
import { UnansweredOrder, UnansweredOrders } from '../unanswered-orders';
import { ExpireUnansweredOrders } from './expire-unanswered-orders';
import { OrderLeftUnexpired } from './order-left-unexpired';

@CommandHandler(ExpireUnansweredOrders)
export class ExpireUnansweredOrdersHandler implements ICommandHandler<ExpireUnansweredOrders> {
  constructor(
    private readonly unanswered: UnansweredOrders,
    private readonly orderBooks: OrderBooks,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<OrderLeftUnexpired[]> {
    const now = this.clock.now();
    const leftUnexpired: OrderLeftUnexpired[] = [];
    for (const order of await this.unanswered.pastAnswerBy(now)) {
      try {
        await this.expire(order, now);
      } catch (failure) {
        leftUnexpired.push({ orderId: order.orderId, failure });
      }
    }
    return leftUnexpired;
  }

  private async expire({ vendorId, marketId, date, orderId }: UnansweredOrder, now: Instant): Promise<void> {
    const day = VendorMarketDay.from({ vendorId, marketId, date });
    const book = await this.orderBooks.forDay(day);
    book.expire(new OrderId(orderId), now);
    await this.orderBooks.save(book, day.vendorId());
  }
}
