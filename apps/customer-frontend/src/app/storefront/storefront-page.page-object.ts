import { provideCloudinaryLoader } from '@angular/common';
import { provideRouter } from '@angular/router';
import { render, RenderResult, screen, within } from '@testing-library/angular';
import { PageObject } from '../core/page-object';
import { StorefrontPage } from './storefront-page';
import { StorefrontFacade } from './storefront.facade';
import { FakeStorefrontFacade } from './fake.storefront.facade';
import { OrderingFacade } from './ordering/ordering.facade';
import { StubOrderingFacade } from './ordering/stub.ordering.facade';

export class StorefrontPageObject extends PageObject<StorefrontPage> {
  private constructor(view: RenderResult<StorefrontPage>) {
    super(view);
  }

  static async render({
    storefront = new FakeStorefrontFacade(),
    ordering = new StubOrderingFacade(),
  }: { storefront?: StorefrontFacade; ordering?: OrderingFacade } = {}) {
    const view = await render(StorefrontPage, {
      providers: [
        provideRouter([]),
        { provide: StorefrontFacade, useValue: storefront },
        { provide: OrderingFacade, useValue: ordering },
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

  openDish(name: string): this {
    return this.press(this.dish(name));
  }

  sheet(): HTMLDialogElement {
    return screen.getByRole('dialog', { hidden: true }) as HTMLDialogElement;
  }

  async pressBackdrop(): Promise<this> {
    this.press(this.sheet());
    await new Promise((resolve) => setTimeout(resolve));
    return this.detectChanges();
  }

  quantity(): HTMLElement {
    return this.queryQuantity() as HTMLElement;
  }

  queryQuantity(): HTMLElement | null {
    return within(this.sheet()).queryByRole('status', { name: 'quantité' });
  }

  decreaseQuantityButton(): HTMLElement {
    return within(this.sheet()).getByRole('button', { name: 'Diminuer la quantité' });
  }

  decreaseQuantity(): this {
    return this.press(this.decreaseQuantityButton());
  }

  increaseQuantity(): this {
    return this.press(within(this.sheet()).getByRole('button', { name: 'Augmenter la quantité' }));
  }

  raiseQuantityTo(quantity: number): this {
    Array.from({ length: quantity - 1 }).forEach(() => this.increaseQuantity());
    return this;
  }

  sheetButton(name: string): HTMLElement {
    return within(this.sheet()).getByRole('button', { name });
  }

  querySheetButton(name: string | RegExp): HTMLElement | null {
    return within(this.sheet()).queryByRole('button', { name });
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
