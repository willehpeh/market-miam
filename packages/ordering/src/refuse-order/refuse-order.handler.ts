import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { OrderBooks, OrderId, VendorMarketDay } from '../order';
import { RefuseOrder } from './refuse-order';

@CommandHandler(RefuseOrder)
export class RefuseOrderHandler implements ICommandHandler<RefuseOrder> {
  constructor(
    private readonly orderBooks: OrderBooks,
    private readonly clock: Clock,
  ) {}

  async execute({ vendorId, marketId, date, orderId }: RefuseOrder): Promise<void> {
    const day = VendorMarketDay.from({ vendorId, marketId, date });
    const book = await this.orderBooks.forDay(day);
    book.refuse(new OrderId(orderId), this.clock.now());
    await this.orderBooks.save(book, day.vendorId());
  }
}
