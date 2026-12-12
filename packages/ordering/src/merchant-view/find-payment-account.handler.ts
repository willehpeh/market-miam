import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { FindPaymentAccount } from './find-payment-account';
import { MerchantView, unregisteredMerchant } from './merchant-view';
import { MerchantViews } from './merchant-views';

@QueryHandler(FindPaymentAccount)
export class FindPaymentAccountHandler implements IQueryHandler<FindPaymentAccount> {
  constructor(private readonly views: MerchantViews) {}

  async execute({ vendorId }: FindPaymentAccount): Promise<MerchantView> {
    return (await this.views.findByVendor(vendorId)) ?? unregisteredMerchant;
  }
}
