import { provideRouter } from '@angular/router';
import { fireEvent, render, RenderResult, screen, within } from '@testing-library/angular';
import { PageObject } from '../../core/page-object';
import { QuantityStepperPageObject } from '../../core/quantity-stepper.page-object';
import { FakeStorefrontFacade } from '../fake.storefront.facade';
import { FakeOrderingFacade } from '../ordering/fake.ordering.facade';
import { OrderingFacade } from '../ordering/ordering.facade';
import { StorefrontFacade } from '../storefront.facade';
import { BasketFacade } from './basket.facade';
import { BasketSheet } from './basket-sheet';
import { FakeBasketFacade } from './fake.basket.facade';

export class BasketSheetObject extends PageObject<BasketSheet> {
  private constructor(view: RenderResult<BasketSheet>) {
    super(view);
  }

  static async render({
    storefront = new FakeStorefrontFacade(),
    basket = new FakeBasketFacade(),
    ordering = new FakeOrderingFacade(true),
  }: { storefront?: StorefrontFacade; basket?: BasketFacade; ordering?: OrderingFacade } = {}): Promise<BasketSheetObject> {
    const view = await render(BasketSheet, {
      providers: [
        provideRouter([]),
        { provide: StorefrontFacade, useValue: storefront },
        { provide: BasketFacade, useValue: basket },
        { provide: OrderingFacade, useValue: ordering },
      ],
    });
    return new BasketSheetObject(view);
  }

  acceptTerms(): this {
    return this.press(this.termsBox());
  }

  nameAs(name: string): this {
    fireEvent.input(this.nameField(), { target: { value: name } });
    return this;
  }

  nameField(): HTMLElement {
    return screen.getByRole('textbox');
  }

  termsBox(): HTMLElement {
    return screen.getByRole('checkbox', { name: /^J'accepte les conditions générales de vente/ });
  }

  order(): this {
    return this.press(this.orderButton());
  }

  orderButton(): HTMLElement {
    return screen.getByRole('button', { name: /^Commander/ });
  }

  heading(): HTMLElement {
    return screen.getByRole('heading', { level: 2 });
  }

  line(dishName: string): HTMLElement {
    return screen.getByRole('group', { name: dishName });
  }

  queryLine(dishName: string): HTMLElement | null {
    return screen.queryByRole('group', { name: dishName });
  }

  quantityOf(dishName: string): HTMLElement {
    return this.stepperOf(dishName).quantity();
  }

  decreaseQuantityOf(dishName: string): this {
    return this.press(this.stepperOf(dishName).decreaseButton());
  }

  increaseButtonOf(dishName: string): HTMLElement {
    return this.stepperOf(dishName).increaseButton();
  }

  increaseQuantityOf(dishName: string): this {
    return this.press(this.stepperOf(dishName).increaseButton());
  }

  removeFromBasket(dishName: string): this {
    return this.press(this.stepperOf(dishName).removeButton());
  }

  withdraw(dishName: string): this {
    return this.press(within(this.line(dishName)).getByRole('button', { name: 'Retirer' }));
  }

  private stepperOf(dishName: string): QuantityStepperPageObject {
    return new QuantityStepperPageObject(() => this.line(dishName));
  }

  pinnedButtons(): HTMLElement[] {
    const actions = screen.queryByRole('group', { name: 'Actions' });
    return actions ? within(actions).queryAllByRole('button') : [];
  }

  pinsWhatDescribesTheOrderButton(): boolean {
    const description = document.getElementById(this.orderButton().getAttribute('aria-describedby') ?? '');
    return screen.getByRole('group', { name: 'Actions' }).contains(description);
  }

  stepsOfOrdering(): HTMLElement[] {
    const steps = screen.queryByRole('list', { name: 'Comment ça marche' });
    return steps ? within(steps).getAllByRole('listitem') : [];
  }

  total(): HTMLElement {
    return screen.getByText('Total TTC').parentElement as HTMLElement;
  }
}
