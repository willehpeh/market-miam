import { Euros } from '../../core/euros';
import { ItemViewModel } from '../storefront-view-model';
import { BasketLine } from './basket-line';
import { PricedLine } from './priced-line';

export class Basket {
  constructor(
    private readonly added: BasketLine[],
    private readonly menu: ItemViewModel[],
  ) {}

  dishCount(): number {
    return this.forSale().reduce((count, line) => count + line.quantity, 0);
  }

  offered(): BasketLine[] {
    return this.lines().map((line) => line.basketLine());
  }

  offersEveryLine(): boolean {
    return this.offered().length === this.added.length;
  }

  lines(): PricedLine[] {
    return this.added.flatMap((line) => {
      const dish = this.menu.find((item) => item.itemId === line.itemId);
      const priced = dish && dish.price.priced(dish, line);
      return priced ? [priced] : [];
    });
  }

  total(): Euros {
    return this.forSale().reduce((total, line) => total.plus(line.price()), Euros.ofCents(0));
  }

  private forSale(): PricedLine[] {
    return this.lines().filter((line) => !line.soldOut);
  }
}
