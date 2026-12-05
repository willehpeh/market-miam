import { VendorId, VendorScopedEvents } from '@market-miam/shared-kernel';
import { OrderBook } from './order-book';
import { VendorMarketDay } from './vendor-market-day';

export class OrderBooks {
  constructor(private readonly vendorEvents: VendorScopedEvents) {}

  async forDay(day: VendorMarketDay): Promise<OrderBook> {
    const book = new OrderBook(day);
    return book.rehydrate(await this.vendorEvents.load(book.streamId()));
  }

  save(book: OrderBook, vendorId: VendorId): Promise<void> {
    return this.vendorEvents.save(book.streamId(), book, vendorId);
  }
}
