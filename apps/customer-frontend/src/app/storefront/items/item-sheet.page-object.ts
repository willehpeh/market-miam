import { fireEvent, RenderResult, screen, within } from '@testing-library/angular';
import { PageObject } from '../../core/page-object';
import { QuantityStepperPageObject } from '../../core/quantity-stepper.page-object';

function pointer(type: string, clientY: number, pointerType = 'touch'): Event {
  const event = new Event(type, { bubbles: true });
  Object.assign(event, { clientY, pointerType, pointerId: 1 });
  return event;
}

export class ItemSheetPageObject extends PageObject<unknown> {
  private finger = 0;
  private readonly stepper = new QuantityStepperPageObject(() => this.dialog());

  constructor(view: RenderResult<unknown>) {
    super(view);
  }

  dialog(): HTMLDialogElement {
    return screen.getByRole('dialog', { hidden: true }) as HTMLDialogElement;
  }

  scroller(): HTMLElement {
    return this.dialog().querySelector('.overflow-y-auto') as HTMLElement;
  }

  photo(): HTMLImageElement {
    return this.queryPhoto() as HTMLImageElement;
  }

  queryPhoto(): HTMLImageElement | null {
    return this.dialog().querySelector('img');
  }

  queryPhotoPlaceholder(): HTMLElement | null {
    return this.dialog().querySelector('.fa-utensils');
  }

  quantity(): HTMLElement {
    return this.stepper.quantity();
  }

  queryQuantity(): HTMLElement | null {
    return this.stepper.queryQuantity();
  }

  decreaseQuantityButton(): HTMLElement {
    return this.stepper.decreaseButton();
  }

  button(name: string): HTMLElement {
    return within(this.dialog()).getByRole('button', { name });
  }

  queryButton(name: string | RegExp): HTMLElement | null {
    return within(this.dialog()).queryByRole('button', { name });
  }

  decreaseQuantity(): this {
    return this.press(this.decreaseQuantityButton());
  }

  increaseButton(): HTMLElement {
    return this.stepper.increaseButton();
  }

  increaseQuantity(): this {
    return this.press(this.stepper.increaseButton());
  }

  formatChoices(): HTMLElement[] {
    return within(this.dialog()).queryAllByRole('radio');
  }

  formats(): HTMLElement {
    return within(this.dialog()).getByRole('group', { name: /formats/i });
  }

  queryStatus(): HTMLElement | null {
    return within(this.dialog()).queryByRole('status');
  }

  formatChoice(name: string): HTMLElement {
    return within(this.dialog()).getByRole('radio', { name });
  }

  format(name: string): HTMLElement {
    return within(this.dialog()).getByRole('radio', { name }).closest('label') as HTMLElement;
  }

  chooseFormat(name: string): this {
    return this.press(within(this.dialog()).getByRole('radio', { name }));
  }

  removeFromBasket(): this {
    return this.press(this.stepper.removeButton());
  }

  raiseQuantityTo(quantity: number): this {
    Array.from({ length: quantity - 1 }).forEach(() => this.increaseQuantity());
    return this;
  }

  addToBasket(): this {
    return this.press(this.addButton());
  }

  addButton(): HTMLElement {
    return within(this.dialog()).getByRole('button', { name: /^Ajouter au panier/ });
  }

  pressClose(): this {
    return this.press(within(this.dialog()).getByRole('button', { name: 'Fermer' }));
  }

  queryCloseButton(): HTMLElement | null {
    return within(this.dialog()).queryByRole('button', { name: 'Fermer' });
  }

  queryActions(): HTMLElement | null {
    return within(this.dialog()).queryByRole('group', { name: 'Actions' });
  }

  pressContent(): this {
    return this.press(within(this.dialog()).getByRole('heading'));
  }

  async pressBackdrop(): Promise<this> {
    this.press(this.dialog());
    return this.afterClosing();
  }

  async afterClosing(): Promise<this> {
    await new Promise((resolve) => setTimeout(resolve));
    return this.detectChanges();
  }

  finishSliding(): this {
    fireEvent(this.dialog(), Object.assign(new Event('transitionend'), { propertyName: 'transform' }));
    return this.detectChanges();
  }

  scroll(scrollTop: number): this {
    fireEvent.scroll(this.scroller(), { target: { scrollTop } });
    return this;
  }

  touch(): this {
    this.finger = 0;
    fireEvent(this.scroller(), pointer('pointerdown', this.finger));
    return this;
  }

  slideDown(distance: number): this {
    this.finger += distance;
    fireEvent(this.scroller(), pointer('pointermove', this.finger));
    return this;
  }

  letGo(): this {
    fireEvent(this.scroller(), pointer('pointerup', this.finger));
    return this;
  }

  loseTheTouch(): this {
    fireEvent(this.scroller(), pointer('pointercancel', this.finger));
    return this;
  }

  dragDownWithMouse(distance: number): this {
    fireEvent(this.scroller(), pointer('pointerdown', 0, 'mouse'));
    fireEvent(this.scroller(), pointer('pointermove', distance, 'mouse'));
    fireEvent(this.scroller(), pointer('pointerup', distance, 'mouse'));
    return this;
  }

  dragDown(distance: number): this {
    return this.touch().slideDown(distance).letGo();
  }
}
