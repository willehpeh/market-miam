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
      return dish ? [new PricedLine(dish.itemId, this.nameOf(dish, line), this.unitPriceOf(dish, line), line.quantity)] : [];
    });
  }

  total(): Euros {
    return this.lines().reduce((total, line) => total.plus(line.price()), Euros.ofCents(0));
  }

  private nameOf(dish: ItemViewModel, line: BasketLine): string {
    return line.variant ? `${dish.name} · ${line.variant}` : dish.name;
  }

  private unitPriceOf(dish: ItemViewModel, line: BasketLine): Euros {
    const format = dish.variants?.find((variant) => variant.name === line.variant);
    return Euros.ofCents(format?.price ?? dish.price ?? 0);
  }
}
