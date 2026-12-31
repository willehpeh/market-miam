import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, ProjectionSubscription } from '@market-miam/event-sourcing';
import { InMemoryMerchantViews, MerchantViewProjection } from '@market-miam/ordering';
import { VendorId } from '@market-miam/shared-kernel';
import {
  accountDisabled,
  accountEnabled,
  detailsAwaited,
  detailsProvided,
  merchantStream,
  registrationConfirmed,
  registrationFailed,
  registrationStarted,
} from '../merchant-events';

describe('MerchantView', () => {
  let store: InMemoryEventStore;
  let views: InMemoryMerchantViews;
  let projection: MerchantViewProjection;
  let subscription: ProjectionSubscription;

  const given = (...history: DomainEvent[]): void =>
    store.seedWith(merchantStream(), history, { vendorId: 'vendor-id' });

  beforeEach(() => {
    store = new InMemoryEventStore();
    views = new InMemoryMerchantViews();
    projection = new MerchantViewProjection(views);
    subscription = new ProjectionSubscription(store, projection, new InMemoryCheckpoint('merchant-view'));
  });

  it('says the merchant’s registration has started once they start one', async () => {
    given(registrationStarted());

    await subscription.poll();

    expect(await views.findByVendor(new VendorId('vendor-id'))).toEqual({ canTakePayments: false, registration: 'started', awaitingDetails: false });
  });

  it('says the merchant’s registration failed once Stripe refuses it', async () => {
    given(registrationStarted(), registrationFailed());

    await subscription.poll();

    expect(await views.findByVendor(new VendorId('vendor-id'))).toEqual({ canTakePayments: false, registration: 'failed', awaitingDetails: false });
  });

  it('says the merchant’s registration has started again once they retry a failed one', async () => {
    given(registrationStarted(), registrationFailed(), registrationStarted());

    await subscription.poll();

    expect(await views.findByVendor(new VendorId('vendor-id'))).toEqual({ canTakePayments: false, registration: 'started', awaitingDetails: false });
  });

  it('says the merchant’s registration is confirmed once Stripe opens their account', async () => {
    given(registrationStarted(), registrationConfirmed());

    await subscription.poll();

    expect(await views.findByVendor(new VendorId('vendor-id'))).toEqual({ canTakePayments: false, registration: 'confirmed', awaitingDetails: true });
  });

  it('says the merchant can take payments once their account takes card payments', async () => {
    given(registrationStarted(), registrationConfirmed(), accountEnabled());

    await subscription.poll();

    expect(await views.findByVendor(new VendorId('vendor-id'))).toEqual({ canTakePayments: true, registration: 'confirmed', awaitingDetails: true });
  });

  it('says the merchant can no longer take payments once their account is disabled', async () => {
    given(registrationStarted(), registrationConfirmed(), accountEnabled(), accountDisabled());

    await subscription.poll();

    expect(await views.findByVendor(new VendorId('vendor-id'))).toEqual({ canTakePayments: false, registration: 'confirmed', awaitingDetails: true });
  });

  it('says an account Stripe has just opened awaits the vendor’s details', async () => {
    given(registrationStarted(), registrationConfirmed());

    await subscription.poll();

    expect(await views.findByVendor(new VendorId('vendor-id'))).toEqual({ canTakePayments: false, registration: 'confirmed', awaitingDetails: true });
  });

  it('says nothing awaits the vendor once they have provided their details', async () => {
    given(registrationStarted(), registrationConfirmed(), detailsProvided());

    await subscription.poll();

    expect(await views.findByVendor(new VendorId('vendor-id'))).toEqual({ canTakePayments: false, registration: 'confirmed', awaitingDetails: false });
  });

  it('says the account awaits the vendor again when Stripe asks for more', async () => {
    given(registrationStarted(), registrationConfirmed(), detailsProvided(), detailsAwaited());

    await subscription.poll();

    expect(await views.findByVendor(new VendorId('vendor-id'))).toEqual({ canTakePayments: false, registration: 'confirmed', awaitingDetails: true });
  });

  it('forgets every merchant on a reset, so a rebuild starts from the log alone', async () => {
    given(registrationStarted(), registrationConfirmed(), accountEnabled());
    await subscription.poll();

    await projection.reset();

    expect(await views.findByVendor(new VendorId('vendor-id'))).toBeUndefined();
  });
});
