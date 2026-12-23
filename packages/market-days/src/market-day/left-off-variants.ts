import { Catalogue, ItemId, VariantId } from '../catalogue';
import { ItemNotPlannedError } from './errors/item-not-planned.error';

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

  confirmOfferedIn(catalogue: Catalogue): void {
    this._dishes.forEach(({ itemId, variantIds }) => {
      const dish = catalogue.itemWithId(itemId);
      variantIds.forEach(variantId => dish.confirmOffers(variantId));
      dish.confirmOffersBeyond(variantIds);
    });
  }

  confirmOnlyAmong(itemIds: ItemId[]): void {
    if (this._dishes.some(dish => !itemIds.some(itemId => itemId.equals(dish.itemId)))) {
      throw new ItemNotPlannedError();
    }
  }

  leavesOff(itemId: ItemId, variantId: VariantId): boolean {
    return this._dishes.some(dish => dish.itemId.equals(itemId) && dish.variantIds.some(leftOff => leftOff.equals(variantId)));
  }

  equals(other: LeftOffVariants): boolean {
    return this._dishes.length === other._dishes.length
      && this._dishes.every(dish => other.leavesOffTheSameOf(dish));
  }

  private leavesOffTheSameOf({ itemId, variantIds }: LeftOffDish): boolean {
    const mine = this._dishes.find(dish => dish.itemId.equals(itemId))?.variantIds ?? [];
    return mine.length === variantIds.length && variantIds.every(variantId => mine.some(candidate => candidate.equals(variantId)));
  }

  value(): Record<string, string[]> {
    return Object.fromEntries(this._dishes.map(dish => [dish.itemId.value(), dish.variantIds.map(variantId => variantId.value())]));
  }
}
