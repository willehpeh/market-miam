import { screen } from '@testing-library/angular';
import { storefrontOf } from '../fake.storefront.facade';
import { StorefrontViewModel } from '../storefront-view-model';
import { BasketPageObject } from './basket-page.page-object';

const CHEZ_MARIE: Extract<StorefrontViewModel, { status: 'published' }> = {
  status: 'published',
  editeur: null,
  vatExempt: false,
  name: 'Chez Marie',
  description: 'Cuisine de marché',
  phone: '0102030405',
  coverReference: null,
  socialImageUrl: null,
  items: [],
  upcomingMarkets: [],
};

describe('BasketPage', () => {
  function open(view: StorefrontViewModel | null): Promise<BasketPageObject> {
    return BasketPageObject.render({ storefront: storefrontOf(view) });
  }

  it('says the basket is empty under Votre panier, and leads back to the dishes', async () => {
    const page = await open(CHEZ_MARIE);

    expect(page.heading()).toHaveTextContent('Votre panier');
    expect(screen.getByText('Votre panier est vide.')).toBeInTheDocument();
    expect(page.dishesLink()).toHaveAttribute('href', '/');
  });

  it('leads back to the storefront under the vendor name', async () => {
    const page = await open(CHEZ_MARIE);

    expect(page.storefrontLink('Chez Marie')).toHaveAttribute('href', '/');
  });
});
