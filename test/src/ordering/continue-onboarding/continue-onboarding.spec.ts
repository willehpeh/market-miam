import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPaymentAccounts, Merchants } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { merchantStream, registrationConfirmed, registrationStarted } from '../merchant-events';

class ContinueOnboarding {
  constructor(readonly vendorId: string) {}
}

class VendorAppAddresses {
  constructor(readonly home: string) {}
}

class ContinueOnboardingHandler {
  constructor(
    readonly merchants: Merchants,
    readonly accounts: InMemoryPaymentAccounts,
    readonly addresses: VendorAppAddresses,
  ) {}

  async execute(command: ContinueOnboarding): Promise<string> {
    return command.vendorId;
  }
}

describe('Continue Onboarding', () => {
  let store: InMemoryEventStore;
  let accounts: InMemoryPaymentAccounts;
  let handler: ContinueOnboardingHandler;

  beforeEach(() => {
    store = new InMemoryEventStore();
    accounts = new InMemoryPaymentAccounts();
    handler = new ContinueOnboardingHandler(
      new Merchants(new VendorScopedEvents(store)),
      accounts,
      new VendorAppAddresses('https://vendor.marketmiam.test'),
    );
  });

  it('answers a link to the payment provider’s onboarding for the vendor’s opened account, back to the vendor app', async () => {
    store.seedWith(merchantStream(), [registrationStarted(), registrationConfirmed()], { vendorId: 'vendor-id' });

    const link = await handler.execute(new ContinueOnboarding('vendor-id'));

    expect(accounts.onboardingAt(link)).toEqual({
      accountId: 'acct_test_1',
      returnAddress: 'https://vendor.marketmiam.test/dashboard',
      refreshAddress: 'https://vendor.marketmiam.test/dashboard/stripe',
    });
  });
});
