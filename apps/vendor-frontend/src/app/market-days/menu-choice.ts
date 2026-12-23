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
    return new MenuChoice(this.includes(itemId) ? this.dishes.filter((dish) => dish !== itemId) : [...this.dishes, itemId], this.leftOff);
  }

  withFormatToggled(itemId: string, variantId: string): MenuChoice {
    return new MenuChoice(this.dishes, { ...this.leftOff, [itemId]: [...(this.leftOff[itemId] ?? []), variantId] });
  }

  itemIds(): string[] {
    return [...this.dishes];
  }

  leftOffVariantIds(): Record<string, string[]> | undefined {
    const entries = Object.entries(this.leftOff).map(([itemId, variantIds]): [string, string[]] => [itemId, [...variantIds]]);
    return entries.length ? Object.fromEntries(entries) : undefined;
  }
}
