import { Query } from '@nestjs/cqrs';
import { OnlineOrdersPauseView } from '../online-orders-pause';

export class FindOnlineOrdersPause extends Query<OnlineOrdersPauseView> {
  constructor(
    readonly vendorId: string,
    readonly marketId: string,
    readonly date: string,
  ) {
    super();
  }
}
