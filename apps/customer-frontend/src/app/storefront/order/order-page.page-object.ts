import { provideRouter } from '@angular/router';
import { render, RenderResult, screen, within } from '@testing-library/angular';
import { PageObject } from '../../core/page-object';
import { BasketFacade } from '../basket/basket.facade';
import { FakeBasketFacade } from '../basket/fake.basket.facade';
import { FakeStorefrontFacade } from '../fake.storefront.facade';
import { StorefrontFacade } from '../storefront.facade';
import { MarketViewModel } from '../storefront-view-model';
import { FakeOrderFacade } from './fake.order.facade';
import { OrderAddress } from './order';
import { OrderFacade } from './order.facade';
import { OrderPage } from './order-page';

export class OrderPageObject extends PageObject<OrderPage> {
  private constructor(view: RenderResult<OrderPage>) {
    super(view);
  }

  static async render({
    address,
    order,
    storefront,
  }: {
    address: OrderAddress;
    order: FakeOrderFacade;
    storefront: StorefrontFacade;
  }): Promise<OrderPageObject> {
    const view = await render(OrderPage, {
      componentInputs: address,
      providers: [
        provideRouter([]),
        { provide: StorefrontFacade, useValue: storefront },
        { provide: BasketFacade, useValue: new FakeBasketFacade() },
        { provide: OrderFacade, useValue: order },
      ],
    });
    return new OrderPageObject(view);
  }

  leave(): void {
    this.view.fixture.destroy();
  }

  lines(): HTMLElement[] {
    return within(screen.getByRole('list', { name: 'Votre commande' })).getAllByRole('listitem');
  }

  currentStep(): number {
    return this.steps().findIndex((step) => step.getAttribute('aria-current') === 'step') + 1;
  }

  steps(): HTMLElement[] {
    const steps = screen.queryByRole('list', { name: 'Suivi de la commande' });
    return steps ? within(steps).getAllByRole('listitem') : [];
  }

  waysToTheExplanation(): number {
    return screen.queryAllByRole('link').filter((link) => link.getAttribute('href') === '/comment-ca-marche').length;
  }

  waysBackToTheStorefront(): number {
    return screen.queryAllByRole('link').filter((link) => link.getAttribute('href') === '/').length;
  }

  startCancelling(): this {
    return this.press(screen.getByRole('button', { name: 'Annuler la commande' })).detectChanges();
  }

  confirmTheCancel(): this {
    return this.press(this.confirmButton()).detectChanges();
  }

  keepTheOrder(): this {
    return this.press(screen.getByRole('button', { name: 'Garder ma commande' })).detectChanges();
  }

  asksToConfirmTheCancel(): boolean {
    return screen.queryByRole('button', { name: 'Oui, annuler' }) !== null;
  }

  confirmButton(): HTMLElement {
    return screen.getByRole('button', { name: 'Oui, annuler' });
  }

  offersTheCancel(): boolean {
    return screen.queryByRole('button', { name: 'Annuler la commande' }) !== null;
  }

  offersTheCancelAfterTheLines(): boolean {
    const lines = screen.getByRole('list', { name: 'Votre commande' });
    const cancel = screen.getByRole('button', { name: 'Annuler la commande' });
    return (lines.compareDocumentPosition(cancel) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
  }

  hasLines(): boolean {
    return screen.queryByRole('list', { name: 'Votre commande' }) !== null;
  }

  ranOut(): HTMLElement | null {
    return screen.queryByRole('strong');
  }
}

export function storefrontNamed(name: string, upcomingMarkets: MarketViewModel[] = []): FakeStorefrontFacade {
  const storefront = new FakeStorefrontFacade();
  storefront.with({
    status: 'published',
    editeur: null,
    vatExempt: false,
    name,
    description: '',
    phone: '',
    coverReference: null,
    socialImageUrl: null,
    items: [],
    upcomingMarkets,
  });
  return storefront;
}
