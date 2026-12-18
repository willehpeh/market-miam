import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { VendorId } from '@market-miam/shared-kernel';
import { Merchants } from '../merchant';
import { PaymentAccounts } from '../payment-accounts';
import { ContinueOnboarding } from './continue-onboarding';
import { VendorAppAddresses } from './vendor-app-addresses';

@CommandHandler(ContinueOnboarding)
export class ContinueOnboardingHandler implements ICommandHandler<ContinueOnboarding> {
  constructor(
    private readonly merchants: Merchants,
    private readonly accounts: PaymentAccounts,
    private readonly addresses: VendorAppAddresses,
  ) {}

  async execute({ vendorId }: ContinueOnboarding): Promise<string> {
    const merchant = await this.merchants.forVendor(new VendorId(vendorId));
    const link = await this.accounts.onboardingLinkFor(merchant.paymentAccount(), this.addresses.onboarding());
    return link.value();
  }
}
