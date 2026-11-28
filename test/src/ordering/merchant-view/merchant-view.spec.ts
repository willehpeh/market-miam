import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, PollingSubscription } from '@market-miam/event-sourcing';
import { InMemoryMerchantViews, MerchantViewProjection } from '@market-miam/ordering';
import { accountDisabled, accountEnabled, merchantStream, registrationConfirmed, registrationStarted } from '../merchant-events';

describe('MerchantView', () => {
  let store: InMemoryEventStore;
  let views: InMemoryMerchantViews;
  let subscription: PollingSubscription;

  const given = (...history: DomainEvent[]): void =>
    store.seedWith(merchantStream(), history, { vendorId: 'vendor-id' });

  beforeEach(() => {
    store = new InMemoryEventStore();
    views = new InMemoryMerchantViews();
    subscription = new PollingSubscription(store, new MerchantViewProjection(views), new InMemoryCheckpoint('merchant-view'));
  });

  it('says the merchant can take payments once their account takes card payments', async () => {
    given(registrationStarted(), registrationConfirmed(), accountEnabled());

    await subscription.poll();

    expect(await views.findByVendor('vendor-id')).toEqual({ canTakePayments: true });
  });

  it('says the merchant can no longer take payments once their account is disabled', async () => {
    given(registrationStarted(), registrationConfirmed(), accountEnabled(), accountDisabled());

    await subscription.poll();

    expect(await views.findByVendor('vendor-id')).toEqual({ canTakePayments: false });
  });
});
