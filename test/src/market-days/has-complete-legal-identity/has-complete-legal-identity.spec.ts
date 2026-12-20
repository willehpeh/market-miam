import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { Vendors } from '@market-miam/market-days';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { legalIdentityProvided, vendorRegistered, vendorStream } from '../vendor-events';

class HasCompleteLegalIdentity {
  constructor(public readonly vendorId: string) {}
}

class HasCompleteLegalIdentityHandler {
  constructor(private readonly vendors: Vendors) {}

  async execute(query: HasCompleteLegalIdentity): Promise<boolean> {
    return false;
  }
}

describe('HasCompleteLegalIdentity', () => {
  let store: InMemoryEventStore;
  let handler: HasCompleteLegalIdentityHandler;

  beforeEach(() => {
    store = new InMemoryEventStore();
    store.seedWith(vendorStream('vendor-id'), [vendorRegistered('vendor-id')], { vendorId: 'vendor-id' });
    handler = new HasCompleteLegalIdentityHandler(new Vendors(new VendorScopedEvents(store)));
  });

  it('answers yes as soon as the legal identity is recorded', async () => {
    store.seedWith(vendorStream('vendor-id'), [legalIdentityProvided('vendor-id')], { vendorId: 'vendor-id' });

    expect(await handler.execute(new HasCompleteLegalIdentity('vendor-id'))).toBe(true);
  });

  it('answers no for a vendor who has not provided one', async () => {
    expect(await handler.execute(new HasCompleteLegalIdentity('vendor-id'))).toBe(false);
  });
});
