import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { Merchants } from '../merchant';
import { ObservePaymentAccount } from './observe-payment-account';

@CommandHandler(ObservePaymentAccount)
export class ObservePaymentAccountHandler implements ICommandHandler<ObservePaymentAccount> {
  constructor(private readonly merchants: Merchants) {}

  async execute(request: ObservePaymentAccount): Promise<void> {
    const vendorId = request.account.vendorId();
    const merchant = await this.merchants.forVendor(vendorId);
    merchant.observePaymentAccount(request.account, new Instant(request.observedAt));
    await this.merchants.save(merchant, vendorId);
  }
}
