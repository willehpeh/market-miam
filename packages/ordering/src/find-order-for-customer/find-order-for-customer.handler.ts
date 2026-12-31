import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Clock, LocalDate, Option } from '@market-miam/common';
import { MarketId } from '@market-miam/shared-kernel';
import { OrderBooks, OrderForCustomer, OrderId, VendorMarketDay } from '../order';
import { PublishedStorefronts, Subdomain } from '../published-storefronts';
import { FindOrderForCustomer } from './find-order-for-customer';

@QueryHandler(FindOrderForCustomer)
export class FindOrderForCustomerHandler implements IQueryHandler<FindOrderForCustomer> {
  constructor(
    private readonly storefronts: PublishedStorefronts,
    private readonly orderBooks: OrderBooks,
    private readonly clock: Clock,
  ) {}

  async execute({ subdomain, marketId, date, orderId }: FindOrderForCustomer): Promise<Option<OrderForCustomer>> {
    const vendor = await this.storefronts.vendorPublishingAt(new Subdomain(subdomain));
    const book = await this.orderBooks.forDay(new VendorMarketDay(vendor, new MarketId(marketId), new LocalDate(date)));
    return book.orderForCustomer(new OrderId(orderId), this.clock.now());
  }
}
