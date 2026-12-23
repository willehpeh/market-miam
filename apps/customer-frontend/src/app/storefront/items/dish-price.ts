import { Euros } from '../../core/euros';
import { BasketLine } from '../basket/basket-line';
import { PricedLine } from '../basket/priced-line';
import { FormatViewModel, ItemViewModel } from '../storefront-view-model';
import { CatalogueItem } from './catalogue-item';
import { VariantAvailability } from './variant-availability';

type PricedDish = Pick<ItemViewModel, 'name' | 'soldOut'>;

export interface DishPrice {
  label(): string;
  priced(dish: PricedDish, line: BasketLine): PricedLine | null;
}

export class FlatPrice implements DishPrice {
  constructor(private readonly price: Euros) {}

  label(): string {
    return this.price.label();
  }

  priced(dish: PricedDish, line: BasketLine): PricedLine {
    return new PricedLine(line, dish.name, this.price, dish.soldOut ?? false);
  }
}

type PricedFormat = { id: string; name: string; price: Euros; soldOut?: boolean };

export class PricePerVariant implements DishPrice {
  constructor(private readonly formats: PricedFormat[]) {}

  label(): string {
    const onSale = this.formats.filter((format) => !format.soldOut);
    const priced = onSale.length > 0 ? onSale : this.formats;
    const lowest = Euros.ofCents(Math.min(...priced.map((format) => format.price.inCents()))).label();
    return this.formats.length > 1 ? `dès ${lowest}` : lowest;
  }

  priced(dish: PricedDish, line: BasketLine): PricedLine | null {
    const format = this.formats.find((each) => each.id === line.variantId);
    return format ? new PricedLine(line, `${dish.name} · ${format.name}`, format.price, (dish.soldOut || format.soldOut) ?? false) : null;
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

export function priceOf(item: CatalogueItem, shown: boolean, availability: VariantAvailability): { price: DishPrice; variants?: FormatViewModel[] } {
  if (item.variants) {
    const formats = item.variants.map((variant) => ({ ...variant, price: Euros.ofCents(variant.price), ...availability.of(variant.id) }));
    return shown
      ? { price: new PricePerVariant(formats), variants: formats }
      : { price: new HiddenPrice(), variants: formats.map(({ id, name, description }) => ({ id, name, description })) };
  }
  return { price: shown ? new FlatPrice(Euros.ofCents(item.price ?? 0)) : new HiddenPrice() };
}
