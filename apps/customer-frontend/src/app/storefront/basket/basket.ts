import { Euros } from '../../core/euros';
import { ItemViewModel } from '../storefront-view-model';
import { BasketLine } from './basket-line';
import { PricedLine } from './priced-line';

export class Basket {
  constructor(private readonly lines: BasketLine[]) {}

  dishCount(): number {
    return this.lines.reduce((count, line) => count + line.quantity, 0);
  }

  total(menu: ItemViewModel[]): Euros {
    return this.lines
      .map((line) => new PricedLine(Euros.ofCents(menu.find((dish) => dish.itemId === line.itemId)?.price ?? 0), line.quantity))
      .reduce((total, line) => total.plus(line.price()), Euros.ofCents(0));
  }
}
