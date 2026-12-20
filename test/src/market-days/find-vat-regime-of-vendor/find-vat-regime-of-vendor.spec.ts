import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { Vendors } from '@market-miam/market-days';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { legalIdentityProvided, vendorRegistered, vendorStream } from '../vendor-events';

class FindVatRegimeOfVendor {
  constructor(public readonly vendorId: string) {}
}

class FindVatRegimeOfVendorHandler {
  constructor(private readonly vendors: Vendors) {}

  async execute(query: FindVatRegimeOfVendor): Promise<string | undefined> {
    return undefined;
  }
}

describe('FindVatRegimeOfVendor', () => {
  let store: InMemoryEventStore;
  let handler: FindVatRegimeOfVendorHandler;

  beforeEach(() => {
    store = new InMemoryEventStore();
    store.seedWith(vendorStream('vendor-id'), [vendorRegistered('vendor-id')], { vendorId: 'vendor-id' });
    handler = new FindVatRegimeOfVendorHandler(new Vendors(new VendorScopedEvents(store)));
  });

  it.each(['assujetti', 'franchise'])('answers the regime the vendor declared: %s', async vatRegime => {
    store.seedWith(vendorStream('vendor-id'), [legalIdentityProvided('vendor-id', { vatRegime })], { vendorId: 'vendor-id' });

    expect(await handler.execute(new FindVatRegimeOfVendor('vendor-id'))).toBe(vatRegime);
  });

  it('answers none for a vendor who has declared no regime', async () => {
    expect(await handler.execute(new FindVatRegimeOfVendor('vendor-id'))).toBeUndefined();
  });
});
