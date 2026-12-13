import { InMemorySubdomainRegistry, InMemoryVendorStorefrontViews } from '@market-miam/market-days';

class FindSubdomainOf {
  constructor(readonly vendorId: string) {}
}

class FindSubdomainOfHandler {
  constructor(
    readonly registry: InMemorySubdomainRegistry,
    readonly storefronts: InMemoryVendorStorefrontViews,
  ) {}

  async execute(query: FindSubdomainOf): Promise<string | undefined> {
    return query.vendorId && undefined;
  }
}

describe('FindSubdomainOf', () => {
  let registry: InMemorySubdomainRegistry;
  let views: InMemoryVendorStorefrontViews;
  let handler: FindSubdomainOfHandler;

  beforeEach(() => {
    registry = new InMemorySubdomainRegistry();
    views = new InMemoryVendorStorefrontViews();
    handler = new FindSubdomainOfHandler(registry, views);
  });

  it('answers the subdomain of the vendor’s published storefront', async () => {
    await registry.register('acme-bakery', 'vendor-id');
    await views.publish('vendor-id');

    expect(await handler.execute(new FindSubdomainOf('vendor-id'))).toBe('acme-bakery');
  });
});
