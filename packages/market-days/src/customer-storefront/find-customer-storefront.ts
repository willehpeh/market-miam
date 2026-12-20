import { Query } from '@nestjs/cqrs';
import { CustomerStorefront } from './customer-storefront';

export class FindCustomerStorefront extends Query<CustomerStorefront> {
  constructor(public readonly vendorId: string) {
    super();
  }
}
