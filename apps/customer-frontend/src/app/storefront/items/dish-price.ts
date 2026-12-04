import { Euros } from '../../core/euros';
import { BasketLine } from '../basket/basket-line';
import { PricedLine } from '../basket/priced-line';
import { FormatViewModel } from '../storefront-view-model';
import { CatalogueItem } from './catalogue-item';

export interface DishPrice {
  label(): string;
  priced(dishName: string, line: BasketLine): PricedLine | null;
}

export class FlatPrice implements DishPrice {
  constructor(private readonly price: Euros) {}

  label(): string {
    return this.price.label();
  }

  priced(dishName: string, line: BasketLine): PricedLine {
    return new PricedLine(line.itemId, dishName, this.price, line.quantity);
  }
}

type PricedFormat = { name: string; price: Euros };

export class PricePerVariant implements DishPrice {
  constructor(private readonly formats: PricedFormat[]) {}

  label(): string {
    return `dès ${Euros.ofCents(Math.min(...this.formats.map((format) => format.price.inCents()))).label()}`;
  }

  priced(dishName: string, line: BasketLine): PricedLine | null {
    const format = this.formats.find((each) => each.name === line.variant);
    return format ? new PricedLine(line.itemId, `${dishName} · ${format.name}`, format.price, line.quantity, format.name) : null;
  }
}

export class HiddenPrice implements DishPrice {
  label(): string {
    return '';
  }

  priced(): null {
    return null;
  }
}

export function priceOf(item: CatalogueItem, shown: boolean): { price: DishPrice; variants?: FormatViewModel[] } {
  if (item.variants) {
    const formats = item.variants.map((variant) => ({ ...variant, price: Euros.ofCents(variant.price) }));
    return shown
      ? { price: new PricePerVariant(formats), variants: formats }
      : { price: new HiddenPrice(), variants: formats.map(({ name, description }) => ({ name, description })) };
  }
  return { price: shown ? new FlatPrice(Euros.ofCents(item.price ?? 0)) : new HiddenPrice() };
}
