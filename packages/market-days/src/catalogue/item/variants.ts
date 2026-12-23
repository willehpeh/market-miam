import { DishLeftWithoutVariantsError } from '../errors/dish-left-without-variants.error';
import { Variant } from './variant';
import { VariantId } from './variant-id';
import { TooFewVariantsError } from '../errors/too-few-variants.error';
import { DuplicateVariantNameError } from '../errors/duplicate-variant-name.error';
import { DuplicateVariantIdError } from '../errors/duplicate-variant-id.error';
import { UnknownVariantError } from '../errors/unknown-variant.error';

export class Variants {
  private readonly _variants: Variant[];

  constructor(variants: Variant[]) {
    if (variants.length < 2) {
      throw new TooFewVariantsError(`An item with variants needs at least two; got ${ variants.length }`);
    }
    const names = variants.map(variant => variant.value().name);
    if (new Set(names).size !== names.length) {
      throw new DuplicateVariantNameError('Variant names must be unique within an item');
    }
    const ids = variants.map(variant => variant.value().id);
    if (new Set(ids).size !== ids.length) {
      throw new DuplicateVariantIdError('Variant IDs must be unique within an item');
    }
    this._variants = variants;
  }

  static fromInputs(inputs: { id?: string; name: string; description: string; price: number }[]): Variants {
    return new Variants(inputs.map(input => new Variant(input.name, input.description, input.price, new VariantId(input.id ?? input.name))));
  }

  confirmOffersBeyond(variantIds: VariantId[]): void {
    if (this._variants.every(variant => variantIds.some(variantId => variant.hasId(variantId)))) {
      throw new DishLeftWithoutVariantsError();
    }
  }

  confirmOffers(variantId: VariantId): void {
    if (!this._variants.some(variant => variant.hasId(variantId))) {
      throw new UnknownVariantError(`No variant ${ variantId.value() } on this dish`);
    }
  }

  // In order: the carte lists variants as the vendor listed them, so swapping two is a change.
  equals(other: Variants): boolean {
    return this._variants.length === other._variants.length
      && this._variants.every((variant, index) => variant.equals(other._variants[index]));
  }

  value(): { id: string; name: string; description: string; price: number }[] {
    return this._variants.map(variant => variant.value());
  }
}
