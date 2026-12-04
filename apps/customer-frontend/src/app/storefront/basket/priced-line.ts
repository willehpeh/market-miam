import { Euros } from '../../core/euros';
import { ItemViewModel } from '../storefront-view-model';
import { BasketLine } from './basket-line';

export class PricedLine {
  constructor(
    readonly itemId: string,
    readonly name: string,
    readonly unitPrice: Euros,
    readonly quantity: number,
    readonly variant?: string,
  ) {}

  static of(dish: ItemViewModel, line: BasketLine): PricedLine | null {
    const format = dish.variants?.find((variant) => variant.name === line.variant);
    const price = format ? format.price : dish.price;
    const name = format ? `${dish.name} · ${format.name}` : dish.name;
    return price === undefined ? null : new PricedLine(dish.itemId, name, Euros.ofCents(price), line.quantity, format?.name);
  }

  key(): string {
    return `${this.itemId}/${this.variant ?? ''}`;
  }

  basketLine(): BasketLine {
    return this.changedTo(this.quantity);
  }

  changedTo(quantity: number): BasketLine {
    return { itemId: this.itemId, quantity, variant: this.variant };
  }

  price(): Euros {
    return this.unitPrice.times(this.quantity);
  }
}
