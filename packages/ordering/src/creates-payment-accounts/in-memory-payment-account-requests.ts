import { Clock } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';
import { PaymentAccounts } from '../payment-accounts';
import { InMemoryPublishedStorefronts, StorefrontAddresses } from '../published-storefronts';
import { DeliverableRequest } from './deliverable-request';
import { PaymentAccountRequest } from './payment-account-request';
import { PaymentAccountRequests } from './payment-account-requests';
import { StartedRegistration } from '../payment-accounts';
import { UndeliverableRequest } from './undeliverable-request';

export class InMemoryPaymentAccountRequests implements PaymentAccountRequests {
  constructor(
    private readonly storefronts: InMemoryPublishedStorefronts,
    private readonly addresses: StorefrontAddresses,
    private readonly accounts: PaymentAccounts,
    private readonly clock: Clock,
  ) {}

  async prepare(started: StartedRegistration): Promise<PaymentAccountRequest> {
    const subdomain = this.storefronts.subdomainOf(new VendorId(started.vendorId));
    return subdomain === undefined
      ? new UndeliverableRequest(started, this.clock)
      : new DeliverableRequest(started, this.addresses.home(subdomain), this.accounts, this.clock);
  }
}
