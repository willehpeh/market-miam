import { FindVendorStorefront, FindVendorStorefrontHandler, InMemoryVendorStorefrontViews } from '@market-miam/market-days';

interface Option<T> {
  orElse<U>(alternative: () => U): T | U;
}

describe('FindVendorStorefront', () => {
  let views: InMemoryVendorStorefrontViews;

  beforeEach(async () => {
    views = new InMemoryVendorStorefrontViews();
    await views.open('vendor-with-a-storefront');
  });

  const storefrontOr = async (vendorId: string, alternative: string) =>
    ((await new FindVendorStorefrontHandler(views).execute(new FindVendorStorefront(vendorId))) as unknown as Option<unknown>).orElse(() => alternative);

  it('answers no storefront for a vendor who has none, beside a vendor who has one', async () => {
    await expect(storefrontOr('vendor-without', 'no storefront')).resolves.toBe('no storefront');
  });
});
