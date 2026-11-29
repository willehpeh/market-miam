import { provideRouter } from '@angular/router';
import { fireEvent, render, RenderResult, screen, within } from '@testing-library/angular';
import { PageObject } from '../../core/page-object';
import { FakeStorefrontFacade } from '../fake.storefront.facade';
import { OrderingFacade } from '../ordering/ordering.facade';
import { StubOrderingFacade } from '../ordering/stub.ordering.facade';
import { StorefrontFacade } from '../storefront.facade';
import { CartePage } from './carte-page';

function pointer(type: string, clientY: number): Event {
  const event = new Event(type, { bubbles: true });
  Object.assign(event, { clientY, pointerType: 'touch', pointerId: 1 });
  return event;
}

export class CartePageObject extends PageObject<CartePage> {
  private finger = 0;

  private constructor(view: RenderResult<CartePage>) {
    super(view);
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

  storefrontLink(): HTMLAnchorElement {
    return this.view.container.querySelector('header a') as HTMLAnchorElement;
  }

  comingSoonNotice(): HTMLElement {
    return screen.getByText('Bientôt en ligne');
  }

  notFoundNotice(): HTMLElement {
    return screen.getByText('Boutique introuvable');
  }

  dishIds(): string[] {
    return Array.from(this.view.container.querySelectorAll<HTMLElement>('button[data-item]')).map(
      (dish) => dish.dataset['item'] as string,
    );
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

  openDish(name: string): this {
    return this.press(this.dish(name));
  }

  sheet(): HTMLDialogElement {
    return screen.getByRole('dialog', { hidden: true }) as HTMLDialogElement;
  }

  sheetScroller(): HTMLElement {
    return this.sheet().querySelector('.overflow-y-auto') as HTMLElement;
  }

  sheetPhoto(): HTMLImageElement {
    return this.querySheetPhoto() as HTMLImageElement;
  }

  querySheetPhoto(): HTMLImageElement | null {
    return this.sheet().querySelector('img');
  }

  sheetIcon(): HTMLElement {
    return this.sheet().querySelector('.fa-utensils') as HTMLElement;
  }

  querySheetButton(name: string | RegExp): HTMLElement | null {
    return within(this.sheet()).queryByRole('button', { name });
  }

  pressSheetContent(): this {
    return this.press(within(this.sheet()).getByRole('heading'));
  }

  async pressBackdrop(): Promise<this> {
    this.press(this.sheet());
    await new Promise((resolve) => setTimeout(resolve));
    return this.detectChanges();
  }

  scrollSheet(scrollTop: number): this {
    fireEvent.scroll(this.sheetScroller(), { target: { scrollTop } });
    return this;
  }

  touchSheet(): this {
    this.finger = 0;
    fireEvent(this.sheetScroller(), pointer('pointerdown', this.finger));
    return this;
  }

  slideSheetDown(distance: number): this {
    this.finger += distance;
    fireEvent(this.sheetScroller(), pointer('pointermove', this.finger));
    return this;
  }

  letGoOfSheet(): this {
    fireEvent(this.sheetScroller(), pointer('pointerup', this.finger));
    return this;
  }

  dragSheetDown(distance: number): this {
    return this.touchSheet().slideSheetDown(distance).letGoOfSheet();
  }
}
