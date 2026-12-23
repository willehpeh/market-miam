import { ListedVariant } from '../catalogue/catalogue';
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

  includes(itemId: string): boolean {
    return this.dishes.includes(itemId);
  }

  offers(itemId: string, variantId: string): boolean {
    return !this.leftOff[itemId]?.includes(variantId);
  }

  formatsOfferedOf(dish: Dish): readonly ListedVariant[] {
    return dish.variants().filter((variant) => this.offers(dish.itemId(), variant.id));
  }

  withDishToggled(itemId: string): MenuChoice {
    const dishes = this.includes(itemId) ? this.dishes.filter((dish) => dish !== itemId) : [...this.dishes, itemId];
    return new MenuChoice(dishes, { ...this.leftOff, [itemId]: [] });
  }

  withFormatToggled(dish: Dish, variantId: string): MenuChoice {
    const itemId = dish.itemId();
    const leftOff = this.leftOff[itemId] ?? [];
    const toggled = this.offers(itemId, variantId) ? [...leftOff, variantId] : leftOff.filter((id) => id !== variantId);
    const choice = new MenuChoice(this.dishes, { ...this.leftOff, [itemId]: toggled });
    return choice.formatsOfferedOf(dish).length ? choice : this.withDishToggled(itemId);
  }

  itemIds(): string[] {
    return [...this.dishes];
  }

  leftOffVariantIds(): Record<string, string[]> | undefined {
    const entries = Object.entries(this.leftOff)
      .filter(([, variantIds]) => variantIds.length > 0)
      .map(([itemId, variantIds]): [string, string[]] => [itemId, [...variantIds]]);
    return entries.length ? Object.fromEntries(entries) : undefined;
  }
}
