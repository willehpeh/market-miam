import { Query } from '@nestjs/cqrs';
import { MerchantView } from './merchant-view';

export class FindPaymentAccount extends Query<MerchantView | undefined> {
  constructor(public readonly vendorId: string) {
    super();
  }
}
