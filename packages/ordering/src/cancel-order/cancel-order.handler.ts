import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Clock, LocalDate } from '@market-miam/common';
import { MarketId } from '@market-miam/shared-kernel';
import { OrderBooks, OrderId, VendorMarketDay } from '../order';
import { PublishedStorefronts, Subdomain } from '../published-storefronts';
import { CancelOrder } from './cancel-order';

@CommandHandler(CancelOrder)
export class CancelOrderHandler implements ICommandHandler<CancelOrder> {
  constructor(
    private readonly orderBooks: OrderBooks,
    private readonly clock: Clock,
    private readonly storefronts: PublishedStorefronts,
  ) {}

  async execute({ subdomain, marketId, date, orderId }: CancelOrder): Promise<void> {
    const vendor = await this.storefronts.vendorPublishingAt(new Subdomain(subdomain));
    const day = new VendorMarketDay(vendor, new MarketId(marketId), new LocalDate(date));
    const book = await this.orderBooks.forDay(day);
    book.cancel(new OrderId(orderId), this.clock.now());
    await this.orderBooks.save(book, vendor);
  }
}
