import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { OrderBooks, OrderId, VendorMarketDay } from '../order';
import { RecordCaptureRefused } from './record-capture-refused';

@CommandHandler(RecordCaptureRefused)
export class RecordCaptureRefusedHandler implements ICommandHandler<RecordCaptureRefused> {
  constructor(private readonly orderBooks: OrderBooks) {}

  async execute({ vendorId, marketId, date, orderId, refusedAt }: RecordCaptureRefused): Promise<void> {
    const day = VendorMarketDay.from({ vendorId, marketId, date });
    const book = await this.orderBooks.forDay(day);
    book.recordCaptureRefusal(new OrderId(orderId), new Instant(refusedAt));
    await this.orderBooks.save(book, day.vendorId());
  }
}
