import { storefrontOf } from '../fake.storefront.facade';
import { StorefrontViewModel } from '../storefront-view-model';
import { StorefrontLayoutPageObject } from './storefront-layout.page-object';

describe('StorefrontLayout', () => {
  function open(view: StorefrontViewModel | null): Promise<StorefrontLayoutPageObject> {
    return StorefrontLayoutPageObject.render({ storefront: storefrontOf(view) });
  }

  it('shows a coming-soon message with the vendor name for an unpublished storefront', async () => {
    const page = await open({ status: 'coming-soon', name: 'Chez Demo' });

    expect(page.comingSoonNotice()).toBeInTheDocument();
    expect(page.vendorName()).toHaveTextContent('Chez Demo');
  });

  it('shows a not-found message when there is no storefront', async () => {
    const page = await open(null);

    expect(page.notFoundNotice()).toBeInTheDocument();
  });
});
