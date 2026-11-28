import { CanTakePayments, CanTakePaymentsHandler, InMemoryMerchantViews, InMemoryPublishedStorefronts } from '@market-miam/ordering';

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

  it('answers yes for the vendor publishing at the subdomain while their view says they can take payments', async () => {
    await views.enable('vendor-id');

    expect(await handler.execute(new CanTakePayments('acme-bakery'))).toBe(true);
  });
});
