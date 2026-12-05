import { Euros } from '../core/euros';
import { MarketPrice } from '../market-prices/market-prices';
import { DishMarketPrice } from '../market-prices/dish-market-price';
import { VariantView } from './catalogue';

export type PricingValue = { price: number } | { variants: VariantView[] };

export interface TypedFormat {
  name: string;
  description: string;
  price: string;
}

export interface Format {
  name(dish: string): string;
  headline(market: DishMarketPrice): string;
  priceForMarket(market: DishMarketPrice): Euros;
  setByMarket(market: DishMarketPrice): boolean;
  asTyped(): TypedFormat;
  marketEntryFor(typed: Euros): MarketPrice;
}

class OwnFormat implements Format {
  constructor(private readonly price: Euros) {}

  name(dish: string): string {
    return dish;
  }

  headline(market: DishMarketPrice): string {
    return this.priceForMarket(market).label();
  }

  priceForMarket(market: DishMarketPrice): Euros {
    return market.forFlat() ?? this.price;
  }

  setByMarket(market: DishMarketPrice): boolean {
    return market.forFlat() !== undefined;
  }

  asTyped(): TypedFormat {
    return { name: '', description: '', price: this.price.asTyped() };
  }

  marketEntryFor(typed: Euros): MarketPrice {
    return typed.inCents();
  }
}

export class NamedFormat implements Format {
  constructor(
    private readonly _name: string,
    private readonly _description: string,
    private readonly _price: Euros,
  ) {}

  static of(view: VariantView): NamedFormat {
    return new NamedFormat(view.name, view.description, Euros.ofCents(view.price));
  }

  name(): string {
    return this._name;
  }

  value(): VariantView {
    return { name: this._name, description: this._description, price: this._price.inCents() };
  }

  // The newline is load-bearing: the carte keeps it (whitespace-pre), so "dès" sits on its
  // own line and the price column stays as narrow as its widest price. A row that does not
  // keep whitespace reads it as a space.
  headline(market: DishMarketPrice): string {
    return `dès\n${this.priceForMarket(market).label()}`;
  }

  priceForMarket(market: DishMarketPrice): Euros {
    return market.forVariant(this._name) ?? this._price;
  }

  setByMarket(market: DishMarketPrice): boolean {
    return market.forVariant(this._name) !== undefined;
  }

  asTyped(): TypedFormat {
    return { name: this._name, description: this._description, price: this._price.asTyped() };
  }

  marketEntryFor(typed: Euros): MarketPrice {
    return { [this._name]: typed.inCents() };
  }
}

// A dish is flat-priced or sold by variant, never both (ADR 0033), so the two kinds answer
// for themselves, as the domain's Pricing does.
export interface Pricing {
  formats(): readonly Format[];

  cheapestAt(market: DishMarketPrice): Format;

  value(): PricingValue;
}

export const Pricing = {
  // The API answers with one of the two; a dish with neither breaks the domain's own rule.
  of(item: { price?: number; variants?: VariantView[] }): Pricing {
    if (item.variants) {
      return new VariantPricing(item.variants.map((variant) => NamedFormat.of(variant)));
    }
    if (item.price === undefined) {
      throw new Error('A dish is priced flat or by variant');
    }
    return new FlatPricing(Euros.ofCents(item.price));
  },

  flat(price: Euros): Pricing {
    return new FlatPricing(price);
  },

  byVariant(variants: NamedFormat[]): Pricing {
    return new VariantPricing(variants);
  },
};

class FlatPricing implements Pricing {
  private readonly own: OwnFormat;

  constructor(private readonly _price: Euros) {
    this.own = new OwnFormat(_price);
  }

  formats(): readonly Format[] {
    return [this.own];
  }

  cheapestAt(): Format {
    return this.own;
  }

  value(): PricingValue {
    return { price: this._price.inCents() };
  }
}

class VariantPricing implements Pricing {
  constructor(private readonly _variants: readonly NamedFormat[]) {}

  formats(): readonly Format[] {
    return this._variants;
  }

  cheapestAt(market: DishMarketPrice): Format {
    return this._variants.reduce((lowest, variant) =>
      variant.priceForMarket(market).isBelow(lowest.priceForMarket(market)) ? variant : lowest,
    );
  }

  value(): PricingValue {
    return { variants: this._variants.map((variant) => variant.value()) };
  }
}
