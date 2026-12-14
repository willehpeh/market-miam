import { ItemId, VariantId } from '../catalogue';

export class DishAvailability {
  constructor(private readonly _itemId: ItemId,
              private readonly _soldOutWhole = false,
              private readonly _soldOutVariants: VariantId[] = []) {}

  isOf(itemId: ItemId): boolean {
    return this._itemId.equals(itemId);
  }

  soldOut(): DishAvailability {
    return new DishAvailability(this._itemId, true, this._soldOutVariants);
  }

  available(): DishAvailability {
    return new DishAvailability(this._itemId, false, this._soldOutVariants);
  }

  variantSoldOut(variantId: VariantId): DishAvailability {
    return new DishAvailability(this._itemId, this._soldOutWhole, [...this._soldOutVariants, variantId]);
  }

  variantAvailable(variantId: VariantId): DishAvailability {
    return new DishAvailability(this._itemId, this._soldOutWhole, this._soldOutVariants.filter(id => !id.equals(variantId)));
  }

  isSoldOut(): boolean {
    return this._soldOutWhole;
  }

  hasSoldOut(variantId: VariantId): boolean {
    return this._soldOutVariants.some(id => id.equals(variantId));
  }
}
