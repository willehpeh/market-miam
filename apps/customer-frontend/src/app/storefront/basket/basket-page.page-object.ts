import { provideRouter } from '@angular/router';
import { render, RenderResult, screen } from '@testing-library/angular';
import { PageObject } from '../../core/page-object';
import { FakeStorefrontFacade } from '../fake.storefront.facade';
import { StorefrontFacade } from '../storefront.facade';
import { BasketPage } from './basket-page';

export class BasketPageObject extends PageObject<BasketPage> {
  private constructor(view: RenderResult<BasketPage>) {
    super(view);
  }

  static async render({ storefront = new FakeStorefrontFacade() }: { storefront?: StorefrontFacade } = {}): Promise<BasketPageObject> {
    const view = await render(BasketPage, {
      providers: [provideRouter([]), { provide: StorefrontFacade, useValue: storefront }],
    });
    return new BasketPageObject(view);
  }

  heading(): HTMLElement {
    return screen.getByRole('heading', { level: 1 });
  }

  storefrontLink(vendorName: string): HTMLElement {
    return screen.getByRole('link', { name: vendorName });
  }

  dishesLink(): HTMLElement {
    return screen.getByRole('link', { name: 'Voir les plats' });
  }
}
