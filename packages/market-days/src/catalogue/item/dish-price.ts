import { MismatchedPricingError } from '../errors/mismatched-pricing.error';
import { ItemName } from './item-name';
import { Price } from './price';

export type MarketPrice = number | Record<string, number>;

export type PricedDish = { price?: number; variants?: { name: string; price: number }[] };

export interface DishPrice {
  overlaidWith(override: DishPrice): DishPrice;
  confirmOverriddenBy(override: DishPrice): void;
  equals(other: DishPrice): boolean;
  overridesSomething(): boolean;
  validated(): DishPrice;
  appliedTo<T extends PricedDish>(dish: T): T;
  value(): MarketPrice;
  overlayOnFlat(base: FlatPrice): DishPrice;
  overlayOnVariants(base: PricePerVariant): DishPrice;
  confirmOverridesFlat(): void;
  confirmOverridesVariants(base: PricePerVariant): void;
  equalsFlat(other: FlatPrice): boolean;
  equalsVariants(other: PricePerVariant): boolean;
}

export class FlatPrice implements DishPrice {
  constructor(private readonly cents: number) {}

  overlaidWith(override: DishPrice): DishPrice {
    return override.overlayOnFlat(this);
  }

  confirmOverriddenBy(override: DishPrice): void {
    override.confirmOverridesFlat();
  }

  equals(other: DishPrice): boolean {
    return other.equalsFlat(this);
  }

  overridesSomething(): boolean {
    return true;
  }

  validated(): DishPrice {
    return new FlatPrice(new Price(this.cents).value());
  }

  appliedTo<T extends PricedDish>(dish: T): T {
    return { ...dish, price: this.cents };
  }

  value(): MarketPrice {
    return this.cents;
  }

  overlayOnFlat(): DishPrice {
    return this;
  }

  overlayOnVariants(base: PricePerVariant): DishPrice {
    return base;
  }

  confirmOverridesFlat(): void {}

  confirmOverridesVariants(): void {
    throw new MismatchedPricingError('A dish sold by variant cannot take a single price');
  }

  equalsFlat(other: FlatPrice): boolean {
    return other.cents === this.cents;
  }

  equalsVariants(): boolean {
    return false;
  }
}

export class PricePerVariant implements DishPrice {
  constructor(private readonly unitPrices: Map<string, number>) {}

  overlaidWith(override: DishPrice): DishPrice {
    return override.overlayOnVariants(this);
  }

  confirmOverriddenBy(override: DishPrice): void {
    override.confirmOverridesVariants(this);
  }

  equals(other: DishPrice): boolean {
    return other.equalsVariants(this);
  }

  overridesSomething(): boolean {
    return this.unitPrices.size > 0;
  }

  validated(): DishPrice {
    return new PricePerVariant(
      new Map([...this.unitPrices].map(([name, cents]) => [new ItemName(name).value(), new Price(cents).value()])),
    );
  }

  appliedTo<T extends PricedDish>(dish: T): T {
    return {
      ...dish,
      variants: dish.variants?.map(variant => ({ ...variant, price: this.unitPrices.get(variant.name) ?? variant.price })),
    };
  }

  value(): MarketPrice {
    return Object.fromEntries(this.unitPrices);
  }

  overlayOnFlat(base: FlatPrice): DishPrice {
    return base;
  }

  overlayOnVariants(base: PricePerVariant): DishPrice {
    return new PricePerVariant(new Map([...base.unitPrices].map(([name, cents]) => [name, this.unitPrices.get(name) ?? cents])));
  }

  confirmOverridesFlat(): void {
    throw new MismatchedPricingError('A flat-priced dish cannot take a price per variant');
  }

  confirmOverridesVariants(base: PricePerVariant): void {
    const unknown = [...this.unitPrices.keys()].filter(name => !base.unitPrices.has(name));
    if (unknown.length > 0) {
      throw new MismatchedPricingError(`This dish has no variant named ${ unknown.join(', ') }`);
    }
  }

  equalsFlat(): boolean {
    return false;
  }

  equalsVariants(other: PricePerVariant): boolean {
    return other.unitPrices.size === this.unitPrices.size
      && [...this.unitPrices].every(([name, cents]) => other.unitPrices.get(name) === cents);
  }
}
