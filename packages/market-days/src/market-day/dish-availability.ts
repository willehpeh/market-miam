import { ItemId, VariantId } from '../catalogue';

export class DishAvailability {
  constructor(private readonly _itemId: ItemId,
              private readonly _soldOutWhole = false,
              private readonly _soldOutVariants: VariantId[] = []) {}

  isOf(itemId: ItemId): boolean {
    return this._itemId.equals(itemId);
  }

  markedSoldOut(): DishAvailability {
    return new DishAvailability(this._itemId, true, this._soldOutVariants);
  }

  markedAvailable(): DishAvailability {
    return new DishAvailability(this._itemId, false, this._soldOutVariants);
  }

  markedVariantSoldOut(variantId: VariantId): DishAvailability {
    return this.isVariantMarkedSoldOut(variantId)
      ? this
      : new DishAvailability(this._itemId, this._soldOutWhole, [...this._soldOutVariants, variantId]);
  }

  markedVariantAvailable(variantId: VariantId): DishAvailability {
    return new DishAvailability(this._itemId, this._soldOutWhole, this._soldOutVariants.filter(id => !id.equals(variantId)));
  }

  isMarkedSoldOut(): boolean {
    return this._soldOutWhole;
  }

  isVariantMarkedSoldOut(variantId: VariantId): boolean {
    return this._soldOutVariants.some(id => id.equals(variantId));
  }

  isVariantSoldOut(variantId: VariantId): boolean {
    return this._soldOutWhole || this.isVariantMarkedSoldOut(variantId);
  }

  isSoldOutAcross(variantIds: VariantId[]): boolean {
    return this._soldOutWhole || (variantIds.length > 0 && variantIds.every(variantId => this.isVariantSoldOut(variantId)));
  }
}
