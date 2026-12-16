import { Query } from '@nestjs/cqrs';
import { OrderForCustomer } from '../order';

export class FindOrderForCustomer extends Query<OrderForCustomer> {
  constructor(
    readonly subdomain: string,
    readonly marketId: string,
    readonly date: string,
    readonly orderId: string,
  ) {
    super();
  }
}
