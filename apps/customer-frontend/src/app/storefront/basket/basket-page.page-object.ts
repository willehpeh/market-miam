import { provideRouter } from '@angular/router';
import { render, RenderResult } from '@testing-library/angular';
import { PageObject } from '../../core/page-object';
import { BasketPage } from './basket-page';

export class BasketPageObject extends PageObject<BasketPage> {
  private constructor(view: RenderResult<BasketPage>) {
    super(view);
  }

  static async render(): Promise<BasketPageObject> {
    const view = await render(BasketPage, { providers: [provideRouter([])] });
    return new BasketPageObject(view);
  }
}
