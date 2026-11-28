import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPublishedStorefronts, IsTakingOrders, IsTakingOrdersHandler, Merchants } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { accountEnabled, merchantStream, registrationConfirmed, registrationStarted } from '../merchant-events';

describe('IsTakingOrders', () => {
  let store: InMemoryEventStore;
  let storefronts: InMemoryPublishedStorefronts;
  let handler: IsTakingOrdersHandler;

  beforeEach(() => {
    store = new InMemoryEventStore();
    storefronts = new InMemoryPublishedStorefronts();
    storefronts.publishAt('acme-bakery', 'vendor-id');
    handler = new IsTakingOrdersHandler(storefronts, new Merchants(new VendorScopedEvents(store)));
  });

  it('answers yes for the storefront of a vendor whose account takes card payments', async () => {
    store.seedWith(merchantStream(), [registrationStarted(), registrationConfirmed(), accountEnabled()], { vendorId: 'vendor-id' });

    expect(await handler.execute(new IsTakingOrders('acme-bakery'))).toBe(true);
  });
});
