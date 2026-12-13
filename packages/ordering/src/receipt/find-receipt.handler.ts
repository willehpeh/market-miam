import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { OrderBooks, OrderId, Receipt, VendorMarketDay } from '../order';
import { FindReceipt } from './find-receipt';

@QueryHandler(FindReceipt)
export class FindReceiptHandler implements IQueryHandler<FindReceipt> {
  constructor(private readonly orderBooks: OrderBooks) {}

  async execute({ vendorId, marketId, date, orderId }: FindReceipt): Promise<Receipt> {
    const book = await this.orderBooks.forDay(VendorMarketDay.from({ vendorId, marketId, date }));
    return book.receiptFor(new OrderId(orderId));
  }
}
