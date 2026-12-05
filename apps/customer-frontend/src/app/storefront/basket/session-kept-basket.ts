import { DOCUMENT, inject, Injectable } from '@angular/core';
import { BasketLine } from './basket-line';
import { KeptBasket } from './kept-basket';

const KEY = 'market-miam.basket';

@Injectable()
export class SessionKeptBasket implements KeptBasket {
  private readonly storage = inject(DOCUMENT).defaultView?.sessionStorage;

  lines(): BasketLine[] {
    try {
      return JSON.parse(this.storage?.getItem(KEY) ?? '[]');
    } catch {
      return [];
    }
  }

  keep(lines: BasketLine[]): void {
    try {
      this.storage?.setItem(KEY, JSON.stringify(lines));
    } catch {
      return;
    }
  }
}
