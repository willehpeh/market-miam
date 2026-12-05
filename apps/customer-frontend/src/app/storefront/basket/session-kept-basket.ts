import { DOCUMENT, inject, Injectable } from '@angular/core';
import { BasketLine } from './basket-line';
import { KeptBasket } from './kept-basket';

const KEY = 'market-miam.basket';

@Injectable()
export class SessionKeptBasket implements KeptBasket {
  private readonly window = inject(DOCUMENT).defaultView;

  lines(): BasketLine[] {
    try {
      return JSON.parse(this.window?.sessionStorage.getItem(KEY) ?? '[]');
    } catch {
      return [];
    }
  }

  keep(lines: BasketLine[]): void {
    try {
      this.window?.sessionStorage.setItem(KEY, JSON.stringify(lines));
    } catch {
      return;
    }
  }
}
