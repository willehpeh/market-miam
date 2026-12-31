import { Clock } from '@market-miam/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { HasPublishedStorefront } from '@market-miam/market-days';
import { FindSubdomainOfVendor } from '@market-miam/vendors';
import {
  DeliverableRequest,
  PaymentAccountRequest,
  PaymentAccountRequests,
  PaymentAccounts,
  StartedRegistration,
  StorefrontAddresses,
  Subdomain,
  UndeliverableRequest,
} from '@market-miam/ordering';

export class UpstreamPaymentAccountRequests implements PaymentAccountRequests {
  constructor(
    private readonly queries: QueryGateway,
    private readonly addresses: StorefrontAddresses,
    private readonly accounts: PaymentAccounts,
    private readonly clock: Clock,
  ) {}

  async prepare(started: StartedRegistration): Promise<PaymentAccountRequest> {
    const subdomain = await this.publishedSubdomainOf(started.vendorId.value());
    return subdomain === undefined
      ? new UndeliverableRequest(started, this.clock)
      : new DeliverableRequest(started, this.addresses.home(new Subdomain(subdomain)), this.accounts, this.clock);
  }

  private async publishedSubdomainOf(vendorId: string): Promise<string | undefined> {
    const published = await this.queries.execute(new HasPublishedStorefront(vendorId));
    return published ? this.queries.execute(new FindSubdomainOfVendor(vendorId)) : undefined;
  }
}
