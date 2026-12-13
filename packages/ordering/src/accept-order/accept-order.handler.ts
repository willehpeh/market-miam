import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { OrderBooks, OrderId, VendorMarketDay } from '../order';
import { AcceptOrder } from './accept-order';

@CommandHandler(AcceptOrder)
export class AcceptOrderHandler implements ICommandHandler<AcceptOrder> {
  constructor(
    private readonly orderBooks: OrderBooks,
    private readonly clock: Clock,
  ) {}

  async execute({ vendorId, marketId, date, orderId }: AcceptOrder): Promise<void> {
    const day = VendorMarketDay.from({ vendorId, marketId, date });
    const book = await this.orderBooks.forDay(day);
    book.accept(new OrderId(orderId), this.clock.now());
    await this.orderBooks.save(book, day.vendorId());
  }
}
