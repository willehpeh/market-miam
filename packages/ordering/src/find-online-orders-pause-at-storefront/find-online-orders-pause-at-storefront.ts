import { Query } from '@nestjs/cqrs';
import { OnlineOrdersPauseView } from '../online-orders-pause';

export class FindOnlineOrdersPauseAtStorefront extends Query<OnlineOrdersPauseView> {
  constructor(
    readonly subdomain: string,
    readonly marketId: string,
  ) {
    super();
  }
}
