import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { MarketId, VendorId } from '@market-miam/shared-kernel';
import { VendorMarketDay } from '../order';
import { FindTodaysOrders } from './find-todays-orders';
import { ListedOrder } from './listed-order';
import { OrderListViews } from './order-list-views';

@QueryHandler(FindTodaysOrders)
export class FindTodaysOrdersHandler implements IQueryHandler<FindTodaysOrders> {
  constructor(
    private readonly views: OrderListViews,
    private readonly clock: Clock,
  ) {}

  execute({ vendorId, marketId }: FindTodaysOrders): Promise<ListedOrder[]> {
    return this.views.forMarketDay(
      new VendorMarketDay(new VendorId(vendorId), new MarketId(marketId), this.clock.now().inParis().date()),
    );
  }
}
