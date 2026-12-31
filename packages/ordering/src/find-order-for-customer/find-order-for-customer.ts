import { Query } from '@nestjs/cqrs';
import { Option } from '@market-miam/common';
import { OrderForCustomer } from '../order';

export class FindOrderForCustomer extends Query<Option<OrderForCustomer>> {
  constructor(
    readonly subdomain: string,
    readonly marketId: string,
    readonly date: string,
    readonly orderId: string,
  ) {
    super();
  }
}
