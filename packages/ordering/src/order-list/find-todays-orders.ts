import { Query } from '@nestjs/cqrs';
import { ListedOrder } from './listed-order';

export class FindTodaysOrders extends Query<ListedOrder[]> {
  constructor(
    public readonly vendorId: string,
    public readonly marketId: string,
  ) {
    super();
  }
}
