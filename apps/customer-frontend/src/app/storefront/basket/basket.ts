import { Euros } from '../../core/euros';
import { ItemViewModel } from '../storefront-view-model';
import { BasketLine } from './basket-line';
import { PricedLine } from './priced-line';

export class Basket {
  constructor(private readonly added: BasketLine[]) {}

  dishCount(): number {
    return this.added.reduce((count, line) => count + line.quantity, 0);
  }

  lines(menu: ItemViewModel[]): PricedLine[] {
    return this.added.flatMap((line) => {
      const dish = menu.find((item) => item.itemId === line.itemId);
      return dish ? [new PricedLine(dish.itemId, dish.name, Euros.ofCents(dish.price ?? 0), line.quantity)] : [];
    });
  }

  total(menu: ItemViewModel[]): Euros {
    return this.added
      .map((line) => new PricedLine(line.itemId, '', Euros.ofCents(menu.find((dish) => dish.itemId === line.itemId)?.price ?? 0), line.quantity))
      .reduce((total, line) => total.plus(line.price()), Euros.ofCents(0));
  }
}
