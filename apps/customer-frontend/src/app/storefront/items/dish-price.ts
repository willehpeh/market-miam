import { Euros } from '../../core/euros';
import { ItemViewModel } from '../storefront-view-model';
import { CatalogueItem } from './catalogue-item';

type Variants = NonNullable<CatalogueItem['variants']>;
type PriceView = Pick<ItemViewModel, 'priceLabel' | 'price' | 'variants'>;

interface DishPrice {
  shown(): PriceView;
  hidden(): PriceView;
}

class FlatPrice implements DishPrice {
  constructor(private readonly price: Euros) {}

  shown(): PriceView {
    return { priceLabel: this.price.label(), price: this.price.inCents() };
  }

  hidden(): PriceView {
    return {};
  }
}

class PricePerVariant implements DishPrice {
  constructor(private readonly variants: Variants) {}

  shown(): PriceView {
    return {
      priceLabel: `dès ${this.cheapest().label()}`,
      variants: this.variants.map((variant) => ({
        name: variant.name,
        description: variant.description,
        priceLabel: Euros.ofCents(variant.price).label(),
        price: variant.price,
      })),
    };
  }

  hidden(): PriceView {
    return { variants: this.variants.map((variant) => ({ name: variant.name, description: variant.description })) };
  }

  private cheapest(): Euros {
    return Euros.ofCents(Math.min(...this.variants.map((variant) => variant.price)));
  }
}

export function dishPrice(item: CatalogueItem): DishPrice {
  return item.variants ? new PricePerVariant(item.variants) : new FlatPrice(Euros.ofCents(item.price ?? 0));
}
