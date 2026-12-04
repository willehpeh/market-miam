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
      return dish ? [new PricedLine(dish.itemId, this.nameOf(dish, line), Euros.ofCents(dish.price ?? 0), line.quantity)] : [];
    });
  }

  private nameOf(dish: ItemViewModel, line: BasketLine): string {
    return line.variant ? `${dish.name} · ${line.variant}` : dish.name;
  }

  total(): Euros {
    return this.lines().reduce((total, line) => total.plus(line.price()), Euros.ofCents(0));
  }
}
