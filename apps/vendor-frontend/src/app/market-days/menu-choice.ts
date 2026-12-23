import { Dish } from '../catalogue/dish';

type LeftOff = Readonly<Record<string, readonly string[]>>;

// What the vendor has ticked for one day: its dishes, and the formats of each left off.
export class MenuChoice {
  private constructor(
    private readonly dishes: readonly string[],
    private readonly leftOff: LeftOff,
  ) {}

  static of(itemIds: readonly string[], leftOff: LeftOff = {}): MenuChoice {
    return new MenuChoice(itemIds, leftOff);
  }

  offers(itemId: string, variantId: string): boolean {
    return !this.leftOff[itemId]?.includes(variantId);
  }

  includes(itemId: string): boolean {
    return this.dishes.includes(itemId);
  }

  withDishToggled(itemId: string): MenuChoice {
    const dishes = this.includes(itemId) ? this.dishes.filter((dish) => dish !== itemId) : [...this.dishes, itemId];
    return new MenuChoice(dishes, { ...this.leftOff, [itemId]: [] });
  }

  withFormatToggled(dish: Dish, variantId: string): MenuChoice {
    const itemId = dish.itemId();
    const leftOff = this.leftOff[itemId] ?? [];
    const toggled = this.offers(itemId, variantId) ? [...leftOff, variantId] : leftOff.filter((id) => id !== variantId);
    const dishes = dish.variants().every((variant) => toggled.includes(variant.id)) ? this.dishes.filter((id) => id !== itemId) : this.dishes;
    return new MenuChoice(dishes, { ...this.leftOff, [itemId]: toggled });
  }

  itemIds(): string[] {
    return [...this.dishes];
  }

  leftOffVariantIds(): Record<string, string[]> | undefined {
    const entries = Object.entries(this.leftOff)
      .filter(([itemId, variantIds]) => this.includes(itemId) && variantIds.length > 0)
      .map(([itemId, variantIds]): [string, string[]] => [itemId, [...variantIds]]);
    return entries.length ? Object.fromEntries(entries) : undefined;
  }
}
