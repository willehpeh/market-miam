import { ItemId, VariantId } from '../catalogue';

type LeftOffDish = { itemId: ItemId; variantIds: VariantId[] };

export class LeftOffVariants {
  private constructor(private readonly _dishes: LeftOffDish[]) {}

  static none(): LeftOffVariants {
    return new LeftOffVariants([]);
  }

  static from(variantIdsByItemId: Record<string, string[]>): LeftOffVariants {
    return new LeftOffVariants(
      Object.entries(variantIdsByItemId)
        .map(([itemId, variantIds]) => ({ itemId: new ItemId(itemId), variantIds: variantIds.map(variantId => new VariantId(variantId)) }))
        .filter(dish => dish.variantIds.length > 0),
    );
  }

  isEmpty(): boolean {
    return this._dishes.length === 0;
  }

  value(): Record<string, string[]> {
    return Object.fromEntries(this._dishes.map(dish => [dish.itemId.value(), dish.variantIds.map(variantId => variantId.value())]));
  }
}
