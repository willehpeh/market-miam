import { ItemId, VariantId } from '../catalogue';
import { LeftOffVariants } from './left-off-variants';
import { MarketDayMenuSet } from './events/market-day-menu-set';

export class Menu {
  private readonly _itemIds: ItemId[];

  constructor(itemIds: ItemId[], private readonly _leftOff = LeftOffVariants.none()) {
    this._itemIds = itemIds.filter((itemId, index) =>
      itemIds.findIndex(candidate => candidate.equals(itemId)) === index);
    _leftOff.confirmOnlyAmong(this._itemIds);
  }

  static recordedIn({ itemIds, leftOffVariantIds = {} }: MarketDayMenuSet['payload']): Menu {
    return new Menu(itemIds.map(itemId => new ItemId(itemId)), LeftOffVariants.from(leftOffVariantIds));
  }

  includes(itemId: ItemId): boolean {
    return this._itemIds.some(candidate => candidate.equals(itemId));
  }

  offers(itemId: ItemId, variantId: VariantId): boolean {
    return this.includes(itemId) && !this._leftOff.leavesOff(itemId, variantId);
  }

  equals(other: Menu): boolean {
    return this._itemIds.length === other._itemIds.length
      && this._itemIds.every(itemId => other.includes(itemId))
      && this._leftOff.equals(other._leftOff);
  }

  itemIds(): ItemId[] {
    return [...this._itemIds];
  }

  value(): { itemIds: string[]; leftOffVariantIds?: Record<string, string[]> } {
    const itemIds = this._itemIds.map(itemId => itemId.value());
    return this._leftOff.isEmpty() ? { itemIds } : { itemIds, leftOffVariantIds: this._leftOff.value() };
  }
}
