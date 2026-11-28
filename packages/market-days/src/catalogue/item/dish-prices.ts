import { DishPrice, FlatPrice, MarketPrice, PricedDish, PricePerVariant } from './dish-price';

export const DishPrices = {
  read(stored: MarketPrice): DishPrice {
    return typeof stored === 'number' ? new FlatPrice(stored) : new PricePerVariant(new Map(Object.entries(stored)));
  },

  of({ price, variants = [] }: PricedDish): DishPrice {
    return price === undefined
      ? new PricePerVariant(new Map(variants.map(variant => [variant.name, variant.price])))
      : new FlatPrice(price);
  },
};
