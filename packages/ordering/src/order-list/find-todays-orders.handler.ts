import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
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
    return this.views.forMarketDay(vendorId, marketId, this.clock.now().inParis().date().value());
  }
}
