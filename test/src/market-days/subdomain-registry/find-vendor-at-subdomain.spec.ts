import { FindVendorAtSubdomain, FindVendorAtSubdomainHandler, InMemorySubdomainRegistry } from '@market-miam/market-days';

describe('FindVendorAtSubdomain', () => {
  let registry: InMemorySubdomainRegistry;
  let handler: FindVendorAtSubdomainHandler;

  beforeEach(() => {
    registry = new InMemorySubdomainRegistry();
    handler = new FindVendorAtSubdomainHandler(registry);
  });

  it('answers the vendor the subdomain is assigned to', async () => {
    await registry.register('acme-bakery', 'vendor-id');

    expect(await handler.execute(new FindVendorAtSubdomain('acme-bakery'))).toBe('vendor-id');
  });

  it('answers no one for a subdomain assigned to no vendor', async () => {
    expect(await handler.execute(new FindVendorAtSubdomain('acme-bakery'))).toBeUndefined();
  });
});
