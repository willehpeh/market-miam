import { provideRouter } from '@angular/router';
import { render, RenderResult, screen, within } from '@testing-library/angular';
import { PageObject } from '../../core/page-object';
import { ItemSheetPageObject } from '../items/item-sheet.page-object';
import { FakeStorefrontFacade } from '../fake.storefront.facade';
import { OrderingFacade } from '../ordering/ordering.facade';
import { StubOrderingFacade } from '../ordering/stub.ordering.facade';
import { StorefrontFacade } from '../storefront.facade';
import { CartePage } from './carte-page';

export class CartePageObject extends PageObject<CartePage> {
  private readonly itemSheet: ItemSheetPageObject;

  private constructor(view: RenderResult<CartePage>) {
    super(view);
    this.itemSheet = new ItemSheetPageObject(view);
  }

  static async render({
    storefront = new FakeStorefrontFacade(),
    ordering = new StubOrderingFacade(),
  }: { storefront?: StorefrontFacade; ordering?: OrderingFacade } = {}) {
    const view = await render(CartePage, {
      providers: [
        provideRouter([]),
        { provide: StorefrontFacade, useValue: storefront },
        { provide: OrderingFacade, useValue: ordering },
      ],
    });
    return new CartePageObject(view);
  }

  heading(): HTMLElement {
    return screen.getByRole('heading', { level: 1 });
  }

  storefrontLink(vendorName: string): HTMLElement {
    return screen.getByRole('link', { name: vendorName });
  }

  comingSoonNotice(): HTMLElement {
    return screen.getByText('Bientôt en ligne');
  }

  notFoundNotice(): HTMLElement {
    return screen.getByText('Boutique introuvable');
  }

  dishes(): HTMLElement[] {
    return within(screen.getByRole('list', { name: 'Notre carte' })).getAllByRole('button');
  }

  dish(name: string): HTMLElement {
    return screen.getByRole('button', { name: (accessibleName) => accessibleName.includes(name) });
  }

  dishPhoto(name: string): HTMLImageElement {
    return this.queryDishPhoto(name) as HTMLImageElement;
  }

  queryDishPhoto(name: string): HTMLImageElement | null {
    return this.dish(name).querySelector('img');
  }

  dishIcon(name: string): HTMLElement {
    return this.dish(name).querySelector('.fa-utensils') as HTMLElement;
  }

  openDish(name: string): ItemSheetPageObject {
    this.press(this.dish(name));
    return this.itemSheet;
  }

  sheet(): ItemSheetPageObject {
    return this.itemSheet;
  }
}
