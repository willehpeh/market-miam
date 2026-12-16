import { QueryGateway } from '@market-miam/event-sourcing';
import { FindSubdomainOf } from '@market-miam/market-days';
import {
  DeliverableRequest,
  PaymentAccountRequest,
  PaymentAccountRequests,
  PaymentAccounts,
  RegistrationFailures,
  StartedRegistration,
  StorefrontAddresses,
  StorefrontNotPublishedError,
  Subdomain,
} from '@market-miam/ordering';

export class MarketDaysPaymentAccountRequests implements PaymentAccountRequests {
  constructor(
    private readonly queries: QueryGateway,
    private readonly addresses: StorefrontAddresses,
    private readonly accounts: PaymentAccounts,
    private readonly failures: RegistrationFailures,
  ) {}

  async prepare(started: StartedRegistration): Promise<PaymentAccountRequest> {
    const subdomain = await this.queries.execute(new FindSubdomainOf(started.vendorId));
    if (subdomain === undefined) {
      throw new StorefrontNotPublishedError();
    }
    return new DeliverableRequest({ ...started, businessUrl: this.addresses.home(new Subdomain(subdomain)) }, this.accounts, this.failures);
  }
}
