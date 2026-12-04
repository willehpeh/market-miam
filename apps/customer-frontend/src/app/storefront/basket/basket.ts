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
    return this.added.reduce((count, line) => count + line.quantity, 0);
  }

  lines(): PricedLine[] {
    return this.added.flatMap((line) => {
      const dish = this.menu.find((item) => item.itemId === line.itemId);
      return dish ? [this.priced(dish, line)] : [];
    });
  }

  total(): Euros {
    return this.lines().reduce((total, line) => total.plus(line.price()), Euros.ofCents(0));
  }

  private priced(dish: ItemViewModel, line: BasketLine): PricedLine {
    const format = dish.variants?.find((variant) => variant.name === line.variant);
    return format
      ? new PricedLine(dish.itemId, `${dish.name} · ${format.name}`, Euros.ofCents(format.price ?? 0), line.quantity, format.name)
      : new PricedLine(dish.itemId, dish.name, Euros.ofCents(dish.price ?? 0), line.quantity);
  }
}
