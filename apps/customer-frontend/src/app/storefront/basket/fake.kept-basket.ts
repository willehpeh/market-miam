import { BasketLine } from './basket-line';
import { KeptBasket } from './kept-basket';

export class FakeKeptBasket implements KeptBasket {
  constructor(private kept: BasketLine[] = []) {}

  lines(): BasketLine[] {
    return this.kept;
  }

  keep(lines: BasketLine[]): void {
    this.kept = lines;
  }
}
