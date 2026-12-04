import { within } from '@testing-library/angular';

export class QuantityStepperPageObject {
  constructor(private readonly container: () => HTMLElement) {}

  quantity(): HTMLElement {
    return this.queryQuantity() as HTMLElement;
  }

  queryQuantity(): HTMLElement | null {
    return within(this.container()).queryByRole('status', { name: 'quantité' });
  }

  decreaseButton(): HTMLElement {
    return within(this.container()).getByRole('button', { name: 'Diminuer la quantité' });
  }

  removeButton(): HTMLElement {
    return within(this.container()).getByRole('button', { name: 'Retirer du panier' });
  }

  increaseButton(): HTMLElement {
    return within(this.container()).getByRole('button', { name: 'Augmenter la quantité' });
  }
}
