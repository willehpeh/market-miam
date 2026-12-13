import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { OrderBooks, OrderId, VendorMarketDay } from '../order';
import { CancelOrder } from './cancel-order';

@CommandHandler(CancelOrder)
export class CancelOrderHandler implements ICommandHandler<CancelOrder> {
  constructor(
    private readonly orderBooks: OrderBooks,
    private readonly clock: Clock,
  ) {}

  async execute({ vendorId, marketId, date, orderId }: CancelOrder): Promise<void> {
    const day = VendorMarketDay.from({ vendorId, marketId, date });
    const book = await this.orderBooks.forDay(day);
    book.cancel(new OrderId(orderId), this.clock.now());
    await this.orderBooks.save(book, day.vendorId());
  }
}
