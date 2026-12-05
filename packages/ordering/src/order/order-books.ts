import { VendorId, VendorScopedEvents } from '@market-miam/shared-kernel';
import { OrderBook } from './order-book';
import { OrderBookId } from './order-book-id';

export class OrderBooks {
  constructor(private readonly vendorEvents: VendorScopedEvents) {}

  async forDay(id: OrderBookId): Promise<OrderBook> {
    return new OrderBook(id).rehydrate(await this.vendorEvents.load(id.streamId()));
  }

  save(book: OrderBook, vendorId: VendorId): Promise<void> {
    return this.vendorEvents.save(book.streamId(), book, vendorId);
  }
}
