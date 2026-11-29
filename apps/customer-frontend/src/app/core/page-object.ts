import { fireEvent, RenderResult } from '@testing-library/angular';

export abstract class PageObject<Component> {
  protected constructor(protected readonly view: RenderResult<Component>) {}

  detectChanges(): this {
    this.view.detectChanges();
    return this;
  }

  protected press(element: HTMLElement): this {
    fireEvent.click(element);
    return this;
  }
}
