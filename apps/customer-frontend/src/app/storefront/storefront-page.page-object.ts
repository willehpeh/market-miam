import { provideCloudinaryLoader } from '@angular/common';
import { provideRouter } from '@angular/router';
import { render, RenderResult, screen, within } from '@testing-library/angular';
import { PageObject } from '../core/page-object';
import { BasketFacade } from './basket/basket.facade';
import { FakeBasketFacade } from './basket/fake.basket.facade';
import { ItemSheetPageObject } from './items/item-sheet.page-object';
import { StorefrontPage } from './storefront-page';
import { StorefrontFacade } from './storefront.facade';
import { FakeStorefrontFacade } from './fake.storefront.facade';
import { OrderingFacade } from './ordering/ordering.facade';
import { StubOrderingFacade } from './ordering/stub.ordering.facade';

export class StorefrontPageObject extends PageObject<StorefrontPage> {
  private readonly itemSheet: ItemSheetPageObject;

  private constructor(view: RenderResult<StorefrontPage>) {
    super(view);
    this.itemSheet = new ItemSheetPageObject(view);
  }

  static async render({
    storefront = new FakeStorefrontFacade(),
    ordering = new StubOrderingFacade(),
    basket = new FakeBasketFacade(),
  }: { storefront?: StorefrontFacade; ordering?: OrderingFacade; basket?: BasketFacade } = {}) {
    const view = await render(StorefrontPage, {
      providers: [
        provideRouter([]),
        { provide: StorefrontFacade, useValue: storefront },
        { provide: OrderingFacade, useValue: ordering },
        { provide: BasketFacade, useValue: basket },
        provideCloudinaryLoader('https://res.cloudinary.com/test-cloud'),
      ],
    });
    return new StorefrontPageObject(view);
  }

  vendorName(): HTMLElement {
    return screen.getByRole('heading', { level: 1 });
  }

  description(text: string | RegExp): HTMLElement {
    return screen.getByText(text);
  }

  phone(): HTMLElement {
    return screen.getByRole('link', { name: /^\d+$/ });
  }

  comingSoonNotice(): HTMLElement {
    return screen.getByText('Bientôt en ligne');
  }

  notFoundNotice(): HTMLElement {
    return screen.getByText('Boutique introuvable');
  }

  cover(): HTMLImageElement {
    return this.queryCover() as HTMLImageElement;
  }

  queryCover(): HTMLImageElement | null {
    return this.view.container.querySelector('app-storefront-hero img');
  }

  nextMarketHeading(): HTMLElement {
    return screen.getByRole('heading', { name: 'Prochain marché' });
  }

  queryNextMarketHeading(): HTMLElement | null {
    return screen.queryByRole('heading', { name: 'Prochain marché' });
  }

  laterMarketsHeading(): HTMLElement {
    return screen.getByRole('heading', { name: 'Marchés suivants' });
  }

  queryLaterMarketsHeading(): HTMLElement | null {
    return screen.queryByRole('heading', { name: 'Marchés suivants' });
  }

  marketCards(): HTMLElement[] {
    return screen.queryAllByRole('article');
  }

  nextMarketCard(): HTMLElement {
    return this.marketCards()[0];
  }

  menu(): HTMLElement {
    return this.queryMenu() as HTMLElement;
  }

  queryMenu(): HTMLElement | null {
    return within(this.nextMarketCard()).queryByRole('list');
  }

  dishes(): HTMLElement[] {
    return within(this.menu()).getAllByRole('button');
  }

  dish(name: string): HTMLElement {
    return screen.getByRole('button', { name: (accessibleName) => accessibleName.includes(name) });
  }

  openDish(name: string): ItemSheetPageObject {
    this.press(this.dish(name));
    return this.itemSheet;
  }

  sheet(): ItemSheetPageObject {
    return this.itemSheet;
  }

  basketLink(): HTMLElement {
    return screen.getByRole('link', { name: /^Panier/ });
  }

  queryBasketLink(): HTMLElement | null {
    return screen.queryByRole('link', { name: /^Panier/ });
  }

  basketLinkRoom(): HTMLElement {
    return this.basketLink().parentElement as HTMLElement;
  }

  carteLink(): HTMLElement {
    return screen.getByRole('link', { name: /notre carte/i });
  }

  footerCredit(): HTMLElement {
    return screen.getByText(/Vitrine mijotée par/);
  }

  footerCreditLink(): HTMLElement {
    return screen.getByRole('link', { name: 'Market Miam' });
  }
}
