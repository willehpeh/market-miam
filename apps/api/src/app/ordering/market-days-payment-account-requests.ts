import { QueryGateway } from '@market-miam/event-sourcing';
import { HasPublishedStorefront } from '@market-miam/market-days';
import { FindSubdomainOfVendor } from '@market-miam/vendors';
import {
  DeliverableRequest,
  PaymentAccountRequest,
  PaymentAccountRequests,
  PaymentAccounts,
  RegistrationFailures,
  StartedRegistration,
  StorefrontAddresses,
  Subdomain,
  UndeliverableRequest,
} from '@market-miam/ordering';

export class MarketDaysPaymentAccountRequests implements PaymentAccountRequests {
  constructor(
    private readonly queries: QueryGateway,
    private readonly addresses: StorefrontAddresses,
    private readonly accounts: PaymentAccounts,
    private readonly failures: RegistrationFailures,
  ) {}

  async prepare(started: StartedRegistration): Promise<PaymentAccountRequest> {
    const subdomain = await this.publishedSubdomainOf(started.vendorId);
    return subdomain === undefined
      ? new UndeliverableRequest(started, this.failures)
      : new DeliverableRequest(started, this.addresses.home(new Subdomain(subdomain)), this.accounts, this.failures);
  }

  private async publishedSubdomainOf(vendorId: string): Promise<string | undefined> {
    const published = await this.queries.execute(new HasPublishedStorefront(vendorId));
    return published ? this.queries.execute(new FindSubdomainOfVendor(vendorId)) : undefined;
  }
}
