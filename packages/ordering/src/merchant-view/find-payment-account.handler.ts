import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { FindPaymentAccount } from './find-payment-account';
import { MerchantView } from './merchant-view';
import { MerchantViews } from './merchant-views';

@QueryHandler(FindPaymentAccount)
export class FindPaymentAccountHandler implements IQueryHandler<FindPaymentAccount> {
  constructor(private readonly views: MerchantViews) {}

  execute({ vendorId }: FindPaymentAccount): Promise<MerchantView | undefined> {
    return this.views.findByVendor(vendorId);
  }
}
