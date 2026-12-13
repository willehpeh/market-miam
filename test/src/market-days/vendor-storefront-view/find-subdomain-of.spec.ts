import { FindSubdomainOf, FindSubdomainOfHandler, InMemorySubdomainRegistry, InMemoryVendorStorefrontViews } from '@market-miam/market-days';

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

  it('answers no subdomain for a storefront opened but not yet published', async () => {
    await registry.register('acme-bakery', 'vendor-id');
    await views.open('vendor-id');

    expect(await handler.execute(new FindSubdomainOf('vendor-id'))).toBeUndefined();
  });
});
