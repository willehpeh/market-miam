import { ItemId, VariantId } from '../catalogue';
import { Menu } from './menu';

class DishVariant {
  constructor(private readonly _itemId: ItemId, private readonly _variantId: VariantId) {}

  is(itemId: ItemId, variantId: VariantId): boolean {
    return this._itemId.equals(itemId) && this._variantId.equals(variantId);
  }

  isOnMenu(menu: Menu): boolean {
    return menu.includes(this._itemId);
  }
}

export class SoldOutVariants {
  constructor(private readonly _variants: DishVariant[] = []) {}

  with(itemId: ItemId, variantId: VariantId): SoldOutVariants {
    return new SoldOutVariants([...this._variants, new DishVariant(itemId, variantId)]);
  }

  without(itemId: ItemId, variantId: VariantId): SoldOutVariants {
    return new SoldOutVariants(this._variants.filter(variant => !variant.is(itemId, variantId)));
  }

  keptBy(menu: Menu): SoldOutVariants {
    return new SoldOutVariants(this._variants.filter(variant => variant.isOnMenu(menu)));
  }

  includes(itemId: ItemId, variantId: VariantId): boolean {
    return this._variants.some(variant => variant.is(itemId, variantId));
  }
}
