import {
  InMemoryCheckpoint,
  InMemoryEventStore,
  PollingSubscription,
} from '@market-miam/event-sourcing';
import {
  OpenStorefront,
  OpenStorefrontHandler,
  OpensStorefronts,
  Storefronts,
} from '@market-miam/market-days';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { FakeCommandGateway } from '../../fake-command-gateway';
import { storefrontOpened, storefrontStream } from '../storefront-events';
import { vendorRegistered, vendorStream } from '../../vendors/vendor-events';

describe('Opens Storefronts', () => {
  let store: InMemoryEventStore;
  let subscription: PollingSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    const commands = new FakeCommandGateway()
      .handling(OpenStorefront, new OpenStorefrontHandler(new Storefronts(new VendorScopedEvents(store))));
    subscription = new PollingSubscription(
      store,
      new OpensStorefronts(commands),
      new InMemoryCheckpoint('storefront-opener'),
    );
  });

  it('opens a storefront for a vendor that has registered', async () => {
    store.seedWith(vendorStream(), [vendorRegistered()], { vendorId: 'vendor-id' });

    await subscription.poll();

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: storefrontStream(), ...storefrontOpened() }),
    ]);
  });
});
