import { ItemId, VariantId } from '../catalogue';

type SoldOutVariant = { itemId: ItemId, variantId: VariantId };

export class SoldOutVariants {
  constructor(private readonly _variants: SoldOutVariant[] = []) {}

  with(itemId: ItemId, variantId: VariantId): SoldOutVariants {
    return new SoldOutVariants([...this._variants, { itemId, variantId }]);
  }

  includes(itemId: ItemId, variantId: VariantId): boolean {
    return this._variants.some(variant => variant.itemId.equals(itemId) && variant.variantId.equals(variantId));
  }
}
