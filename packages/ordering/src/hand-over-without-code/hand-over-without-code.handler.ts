import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { OrderBooks, OrderId, VendorMarketDay } from '../order';
import { HandOverWithoutCode } from './hand-over-without-code';

@CommandHandler(HandOverWithoutCode)
export class HandOverWithoutCodeHandler implements ICommandHandler<HandOverWithoutCode> {
  constructor(
    private readonly orderBooks: OrderBooks,
    private readonly clock: Clock,
  ) {}

  async execute({ vendorId, marketId, date, orderId }: HandOverWithoutCode): Promise<void> {
    const day = VendorMarketDay.from({ vendorId, marketId, date });
    const book = await this.orderBooks.forDay(day);
    book.handOverWithoutCode(new OrderId(orderId), this.clock.now());
    await this.orderBooks.save(book, day.vendorId());
  }
}
