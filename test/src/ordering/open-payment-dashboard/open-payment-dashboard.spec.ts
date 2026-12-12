import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPaymentAccounts, Merchants } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { merchantStream, registrationConfirmed, registrationStarted } from '../merchant-events';

class OpenPaymentDashboard {
  constructor(readonly vendorId: string) {}
}

class OpenPaymentDashboardHandler {
  constructor(
    readonly merchants: Merchants,
    readonly accounts: InMemoryPaymentAccounts,
  ) {}

  async execute(command: OpenPaymentDashboard): Promise<string> {
    return command.vendorId;
  }
}

describe('Open Payment Dashboard', () => {
  let store: InMemoryEventStore;
  let accounts: InMemoryPaymentAccounts;
  let handler: OpenPaymentDashboardHandler;

  beforeEach(() => {
    store = new InMemoryEventStore();
    accounts = new InMemoryPaymentAccounts();
    handler = new OpenPaymentDashboardHandler(new Merchants(new VendorScopedEvents(store)), accounts);
  });

  it('answers a link to the payment provider’s dashboard for the vendor’s account', async () => {
    store.seedWith(merchantStream(), [registrationStarted(), registrationConfirmed()], { vendorId: 'vendor-id' });

    const link = await handler.execute(new OpenPaymentDashboard('vendor-id'));

    expect(accounts.dashboardAt(link)).toBe('acct_test_1');
  });
});
