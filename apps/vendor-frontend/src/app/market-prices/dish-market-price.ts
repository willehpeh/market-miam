import { Euros } from '../core/euros';
import { MarketPrice } from './market-prices';

export interface DishMarketPrice {
  forFlat(): Euros | undefined;
  forVariant(name: string): Euros | undefined;
}

class FlatMarketPrice implements DishMarketPrice {
  constructor(private readonly price: Euros) {}

  forFlat(): Euros {
    return this.price;
  }

  forVariant(): undefined {
    return undefined;
  }
}

class MarketPricePerVariant implements DishMarketPrice {
  constructor(private readonly prices: Map<string, Euros>) {}

  forFlat(): undefined {
    return undefined;
  }

  forVariant(name: string): Euros | undefined {
    return this.prices.get(name);
  }
}

class NoMarketPrice implements DishMarketPrice {
  forFlat(): undefined {
    return undefined;
  }

  forVariant(): undefined {
    return undefined;
  }
}

export const DishMarketPrices = {
  read(stored: MarketPrice | undefined): DishMarketPrice {
    if (stored === undefined) {
      return new NoMarketPrice();
    }
    return typeof stored === 'number'
      ? new FlatMarketPrice(Euros.ofCents(stored))
      : new MarketPricePerVariant(new Map(Object.entries(stored).map(([name, cents]) => [name, Euros.ofCents(cents)])));
  },

  atCarte(): DishMarketPrice {
    return new NoMarketPrice();
  },

  write(entries: readonly MarketPrice[]): MarketPrice | undefined {
    const [first, ...rest] = entries;
    if (first === undefined) {
      return undefined;
    }
    return typeof first === 'number' ? first : Object.assign({}, first, ...rest);
  },
};
