import { Euros } from '../core/euros';
import { MarketPrice } from '../market-prices/market-prices';
import { DishMarketPrices } from '../market-prices/dish-market-price';
import { VariantView } from './catalogue';

export type PricingValue = { price: number } | { variants: VariantView[] };

export class Variant {
  constructor(
    private readonly _name: string,
    private readonly _description: string,
    private readonly _price: Euros,
  ) {}

  static of(view: VariantView): Variant {
    return new Variant(view.name, view.description, Euros.ofCents(view.price));
  }

  name(): string {
    return this._name;
  }

  description(): string {
    return this._description;
  }

  price(): Euros {
    return this._price;
  }

  value(): VariantView {
    return { name: this._name, description: this._description, price: this._price.inCents() };
  }
}

// One price a dish carries, as one market charges it: the carte's, unless the market names
// its own.
export class MarketRow {
  constructor(
    private readonly _variant: string | null,
    private readonly _carte: Euros,
    private readonly _market: Euros | undefined,
  ) {}

  // The variant it prices, or null for a flat dish's one price.
  variant(): string | null {
    return this._variant;
  }

  carte(): Euros {
    return this._carte;
  }

  market(): Euros | undefined {
    return this._market;
  }

  charged(): Euros {
    return this._market ?? this._carte;
  }

  quote(labelled: (charged: Euros) => string): Quote {
    return { label: labelled(this.charged()), setByMarket: this._market !== undefined };
  }
}

export interface Quote {
  label: string;
  setByMarket: boolean;
}

// A dish is flat-priced or sold by variant, never both (ADR 0033), so the two kinds answer
// for themselves, as the domain's Pricing does.
export interface Pricing {
  isFlat(): this is FlatPricing;

  isSoldByVariant(): this is VariantPricing;

  // None for a flat dish.
  variants(): readonly Variant[];

  // One row per price the dish carries. A market price whose shape disagrees with the dish
  // is ignored rather than shown, the answer the read side already gives it: the vendor
  // sees the carte price and can retype.
  marketRows(market: MarketPrice | undefined): MarketRow[];

  // What the vendor typed, one per row of marketRows and in its order. A blank row sells at
  // the carte price, and a flat dish left blank has no market price at all.
  marketPriceFrom(typed: readonly (Euros | null)[]): MarketPrice | undefined;

  value(): PricingValue;

  label(): string;

  // The cheapest row is what the dish is quoted at, and whether the market set it.
  quoteAt(market: MarketPrice | undefined): Quote;
}

export const Pricing = {
  // The API answers with one of the two; a dish with neither breaks the domain's own rule.
  of(item: { price?: number; variants?: VariantView[] }): Pricing {
    if (item.variants) {
      return new VariantPricing(item.variants.map((variant) => Variant.of(variant)));
    }
    if (item.price === undefined) {
      throw new Error('A dish is priced flat or by variant');
    }
    return new FlatPricing(Euros.ofCents(item.price));
  },

  flat(price: Euros): Pricing {
    return new FlatPricing(price);
  },

  byVariant(variants: Variant[]): Pricing {
    return new VariantPricing(variants);
  },
};

class FlatPricing implements Pricing {
  constructor(private readonly _price: Euros) {}

  price(): Euros {
    return this._price;
  }

  isFlat(): this is FlatPricing {
    return true;
  }

  isSoldByVariant(): this is VariantPricing {
    return false;
  }

  variants(): readonly Variant[] {
    return [];
  }

  marketRows(market: MarketPrice | undefined): MarketRow[] {
    return [new MarketRow(null, this._price, DishMarketPrices.read(market).forFlat())];
  }

  marketPriceFrom([typed]: readonly (Euros | null)[]): MarketPrice | undefined {
    return typed?.inCents();
  }

  value(): PricingValue {
    return { price: this._price.inCents() };
  }

  label(): string {
    return this._price.label();
  }

  quoteAt(market: MarketPrice | undefined): Quote {
    const [row] = this.marketRows(market);
    return row.quote((charged) => charged.label());
  }
}

class VariantPricing implements Pricing {
  constructor(private readonly _variants: readonly Variant[]) {}

  isFlat(): this is FlatPricing {
    return false;
  }

  isSoldByVariant(): this is VariantPricing {
    return true;
  }

  variants(): readonly Variant[] {
    return this._variants;
  }

  marketRows(market: MarketPrice | undefined): MarketRow[] {
    const read = DishMarketPrices.read(market);
    return this._variants.map((variant) => new MarketRow(variant.name(), variant.price(), read.forVariant(variant.name())));
  }

  marketPriceFrom(typed: readonly (Euros | null)[]): MarketPrice | undefined {
    const priced = this._variants.flatMap((variant, row): [string, number][] => {
      const price = typed[row];
      return price ? [[variant.name(), price.inCents()]] : [];
    });
    return Object.fromEntries(priced);
  }

  value(): PricingValue {
    return { variants: this._variants.map((variant) => variant.value()) };
  }

  label(): string {
    return this.quoteAt(undefined).label;
  }

  // The newline is load-bearing: the carte keeps it (whitespace-pre), so "dès" sits on its
  // own line and the price column stays as narrow as its widest price. A row that does not
  // keep whitespace reads it as a space.
  quoteAt(market: MarketPrice | undefined): Quote {
    const cheapest = this.marketRows(market).reduce((lowest, row) =>
      row.charged().isBelow(lowest.charged()) ? row : lowest,
    );
    return cheapest.quote((charged) => `dès\n${charged.label()}`);
  }
}
