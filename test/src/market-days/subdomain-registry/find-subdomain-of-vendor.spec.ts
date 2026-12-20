import { FindSubdomainOfVendor, FindSubdomainOfVendorHandler, InMemorySubdomainRegistry } from '@market-miam/market-days';

describe('FindSubdomainOfVendor', () => {
  let registry: InMemorySubdomainRegistry;
  let handler: FindSubdomainOfVendorHandler;

  beforeEach(() => {
    registry = new InMemorySubdomainRegistry();
    handler = new FindSubdomainOfVendorHandler(registry);
  });

  it('answers the subdomain assigned to the vendor', async () => {
    await registry.register('acme-bakery', 'vendor-id');

    expect(await handler.execute(new FindSubdomainOfVendor('vendor-id'))).toBe('acme-bakery');
  });

  it('answers no subdomain for a vendor assigned none', async () => {
    expect(await handler.execute(new FindSubdomainOfVendor('vendor-id'))).toBeUndefined();
  });
});
