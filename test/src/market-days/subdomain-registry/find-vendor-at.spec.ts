import { FindVendorAt, FindVendorAtHandler, InMemorySubdomainRegistry } from '@market-miam/market-days';

describe('FindVendorAt', () => {
  let registry: InMemorySubdomainRegistry;
  let handler: FindVendorAtHandler;

  beforeEach(() => {
    registry = new InMemorySubdomainRegistry();
    handler = new FindVendorAtHandler(registry);
  });

  it('answers the vendor the subdomain is assigned to', async () => {
    await registry.register('acme-bakery', 'vendor-id');

    expect(await handler.execute(new FindVendorAt('acme-bakery'))).toBe('vendor-id');
  });

  it('answers no one for a subdomain assigned to no vendor', async () => {
    expect(await handler.execute(new FindVendorAt('acme-bakery'))).toBeUndefined();
  });
});
