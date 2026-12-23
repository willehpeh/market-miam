import { Price } from './price';
import { Variants } from './variants';
import { InvalidItemPricingError } from '../errors/invalid-item-pricing.error';
import { DishPrice, FlatPrice } from './dish-price';
import { DishPrices } from './dish-prices';
import { VariantId } from './variant-id';
import { DishWithoutVariantsError } from '../errors/dish-without-variants.error';
import { DishSoldByVariantError } from '../errors/dish-sold-by-variant.error';

type PricingInput = { price?: number; variants?: { id?: string; name: string; description: string; price: number }[] };

type PricingSnapshot = { price: number } | { variants: { id?: string; name: string; description: string; price: number }[] };

export interface Pricing {
  confirmMatchedBy(override: DishPrice): void;
  confirmOffers(variantId: VariantId): void;
  confirmOffersBeyond(variantIds: VariantId[]): void;
  confirmSoldWhole(): void;
  equals(other: Pricing): boolean;
  equalsFlat(other: FlatPricing): boolean;
  equalsVariants(other: VariantPricing): boolean;
  value(): PricingSnapshot;
}

export class FlatPricing implements Pricing {
  constructor(private readonly _price: Price) {}

  confirmMatchedBy(override: DishPrice): void {
    new FlatPrice(this._price.value()).confirmOverriddenBy(override);
  }

  confirmOffers(variantId: VariantId): void {
    throw new DishWithoutVariantsError(`A dish without variants has no variant ${ variantId.value() }`);
  }

  confirmOffersBeyond(): void {
    return;
  }

  confirmSoldWhole(): void {
    return;
  }

  equals(other: Pricing): boolean {
    return other.equalsFlat(this);
  }

  equalsFlat(other: FlatPricing): boolean {
    return this._price.equals(other._price);
  }

  equalsVariants(): boolean {
    return false;
  }

  value(): PricingSnapshot {
    return { price: this._price.value() };
  }
}

export class VariantPricing implements Pricing {
  constructor(private readonly _variants: Variants) {}

  confirmMatchedBy(override: DishPrice): void {
    DishPrices.of({ variants: this._variants.value() }).confirmOverriddenBy(override);
  }

  confirmOffers(variantId: VariantId): void {
    this._variants.confirmOffers(variantId);
  }

  confirmOffersBeyond(variantIds: VariantId[]): void {
    this._variants.confirmOffersBeyond(variantIds);
  }

  confirmSoldWhole(): void {
    throw new DishSoldByVariantError('A dish with variants is sold out variant by variant');
  }

  equals(other: Pricing): boolean {
    return other.equalsVariants(this);
  }

  equalsFlat(): boolean {
    return false;
  }

  equalsVariants(other: VariantPricing): boolean {
    return this._variants.equals(other._variants);
  }

  value(): PricingSnapshot {
    return { variants: this._variants.value() };
  }
}

export const Pricing = {
  from(input: PricingInput): Pricing {
    if (input.price !== undefined && input.variants !== undefined) {
      throw new InvalidItemPricingError('An item cannot have both a price and variants');
    }
    if (input.variants !== undefined) {
      return new VariantPricing(Variants.fromInputs(input.variants));
    }
    if (input.price === undefined) {
      throw new InvalidItemPricingError('An item must have either a price or variants');
    }
    return new FlatPricing(new Price(input.price));
  },
};
