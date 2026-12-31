import {
  CanTakePayments,
  CanTakePaymentsHandler,
  InMemoryMerchantViews,
  InMemoryPublishedStorefronts,
  StorefrontNotPublishedError,
} from '@market-miam/ordering';
import { VendorId } from '@market-miam/shared-kernel';

describe('CanTakePayments', () => {
  let storefronts: InMemoryPublishedStorefronts;
  let views: InMemoryMerchantViews;
  let handler: CanTakePaymentsHandler;

  beforeEach(() => {
    storefronts = new InMemoryPublishedStorefronts();
    storefronts.publishAt('acme-bakery', 'vendor-id');
    views = new InMemoryMerchantViews();
    handler = new CanTakePaymentsHandler(storefronts, views);
  });

  const openedFor = async (vendorId: string): Promise<void> => {
    await views.startRegistration(new VendorId(vendorId));
    await views.confirmRegistration(new VendorId(vendorId));
  };

  it('says the vendor publishing at the subdomain can take payments while their account takes card payments', async () => {
    await openedFor('vendor-id');
    await views.enable(new VendorId('vendor-id'));

    expect(await handler.execute(new CanTakePayments('acme-bakery'))).toBe(true);
  });

  it.each<[string, () => Promise<void>]>([
    [
      'once their account is disabled',
      () => openedFor('vendor-id').then(() => views.enable(new VendorId('vendor-id'))).then(() => views.disable(new VendorId('vendor-id'))),
    ],
    ['before their account takes card payments', async () => undefined],
  ])('says the vendor publishing at the subdomain cannot take payments %s', async (_, arrange) => {
    await arrange();

    expect(await handler.execute(new CanTakePayments('acme-bakery'))).toBe(false);
  });

  it('refuses a subdomain where no storefront is published', async () => {
    await expect(handler.execute(new CanTakePayments('nobody-bakery'))).rejects.toThrow(StorefrontNotPublishedError);
  });
});
