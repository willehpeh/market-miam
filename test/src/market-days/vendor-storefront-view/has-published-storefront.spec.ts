import { InMemoryVendorStorefrontViews, HasPublishedStorefront, HasPublishedStorefrontHandler } from '@market-miam/market-days';

describe('HasPublishedStorefront', () => {
  let views: InMemoryVendorStorefrontViews;
  let handler: HasPublishedStorefrontHandler;

  beforeEach(() => {
    views = new InMemoryVendorStorefrontViews();
    handler = new HasPublishedStorefrontHandler(views);
  });

  it('answers yes for a vendor whose storefront is published', async () => {
    await views.publish('vendor-id');

    expect(await handler.execute(new HasPublishedStorefront('vendor-id'))).toBe(true);
  });

  it('answers no for a vendor whose storefront is not yet published', async () => {
    await views.open('vendor-id');

    expect(await handler.execute(new HasPublishedStorefront('vendor-id'))).toBe(false);
  });

  it('answers no for a vendor with no storefront at all', async () => {
    expect(await handler.execute(new HasPublishedStorefront('vendor-id'))).toBe(false);
  });
});
