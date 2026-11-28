import { DishPrice, DishPrices, ItemId, MarketPrice } from '../../catalogue/item';

// What a vendor charges at one market: itemId → cents for a flat dish, variant name →
// cents for a variant one. Sparse — anything it does not name is sold at the catalogue
// price (ADR 0052).
export type PriceList = Record<string, MarketPrice>;

// Validated on the way in, so what the list holds is already whole cents (ADR 0007). A dish
// naming none of its variants says what leaving it out says — sold at catalogue prices — so
// it is dropped rather than stored: keeping it would make two lists that mean the same thing
// compare unequal, and a vendor selecting a dish and typing nothing would land an event
// saying nothing.
export class MarketPrices {
  private readonly _prices: Map<string, DishPrice>;

  constructor(prices: PriceList = {}) {
    this._prices = new Map(
      Object.entries(prices)
        .map(([itemId, price]): [string, DishPrice] => [itemId, DishPrices.read(price).validated()])
        .filter(([, price]) => price.overridesSomething()),
    );
  }

  // Key order is not a change. A vendor re-submitting the same prices in a different order
  // has repriced nothing, the same reason a reordered menu raises no event.
  equals(other: MarketPrices): boolean {
    return this._prices.size === other._prices.size
      && [...this._prices].every(([itemId, price]) => this.samePriceAt(other, itemId, price));
  }

  // Addressed the way the catalogue asks for them, so no caller has to take the list
  // apart to hand it over.
  byItem(): Map<ItemId, DishPrice> {
    return new Map([...this._prices].map(([itemId, price]) => [new ItemId(itemId), price]));
  }

  value(): PriceList {
    return Object.fromEntries([...this._prices].map(([itemId, price]) => [itemId, price.value()]));
  }

  private samePriceAt(other: MarketPrices, itemId: string, price: DishPrice): boolean {
    const theirs = other._prices.get(itemId);
    return theirs !== undefined && price.equals(theirs);
  }
}
