import { screen } from '@testing-library/angular';
import { BasketPageObject } from './basket-page.page-object';

describe('BasketPage', () => {
  it('says the basket is empty under Votre panier, and leads back to the dishes', async () => {
    const page = await BasketPageObject.render();

    expect(page.heading()).toHaveTextContent('Votre panier');
    expect(screen.getByText('Votre panier est vide.')).toBeInTheDocument();
    expect(page.dishesLink()).toHaveAttribute('href', '/');
  });
});
