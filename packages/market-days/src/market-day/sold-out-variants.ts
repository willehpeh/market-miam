import { ItemId, VariantId } from '../catalogue';
import { Menu } from './menu';

type SoldOutVariant = { itemId: ItemId, variantId: VariantId };

export class SoldOutVariants {
  constructor(private readonly _variants: SoldOutVariant[] = []) {}

  with(itemId: ItemId, variantId: VariantId): SoldOutVariants {
    return new SoldOutVariants([...this._variants, { itemId, variantId }]);
  }

  without(itemId: ItemId, variantId: VariantId): SoldOutVariants {
    return new SoldOutVariants(this._variants.filter(variant => !(variant.itemId.equals(itemId) && variant.variantId.equals(variantId))));
  }

  keptBy(menu: Menu): SoldOutVariants {
    return new SoldOutVariants(this._variants.filter(variant => menu.includes(variant.itemId)));
  }

  includes(itemId: ItemId, variantId: VariantId): boolean {
    return this._variants.some(variant => variant.itemId.equals(itemId) && variant.variantId.equals(variantId));
  }
}
