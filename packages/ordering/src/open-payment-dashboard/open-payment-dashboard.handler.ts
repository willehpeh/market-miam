import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { VendorId } from '@market-miam/shared-kernel';
import { Merchants } from '../merchant';
import { PaymentAccounts } from '../payment-accounts';
import { OpenPaymentDashboard } from './open-payment-dashboard';

@CommandHandler(OpenPaymentDashboard)
export class OpenPaymentDashboardHandler implements ICommandHandler<OpenPaymentDashboard> {
  constructor(
    private readonly merchants: Merchants,
    private readonly accounts: PaymentAccounts,
  ) {}

  async execute({ vendorId }: OpenPaymentDashboard): Promise<string> {
    const merchant = await this.merchants.forVendor(new VendorId(vendorId));
    const link = await this.accounts.dashboardLinkFor(merchant.paymentAccount());
    return link.value();
  }
}
