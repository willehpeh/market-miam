import { ItemId, VariantId } from '../catalogue';
import { DishAvailability } from './dish-availability';
import { Menu } from './menu';

export class MenuAvailability {
  constructor(private readonly _dishes: DishAvailability[] = []) {}

  onMenu(menu: Menu): MenuAvailability {
    return new MenuAvailability(menu.value()
      .map(itemId => new ItemId(itemId))
      .map(itemId => this.dish(itemId) ?? new DishAvailability(itemId)));
  }

  soldOut(itemId: ItemId): MenuAvailability {
    return this.changing(itemId, dish => dish.soldOut());
  }

  available(itemId: ItemId): MenuAvailability {
    return this.changing(itemId, dish => dish.available());
  }

  variantSoldOut(itemId: ItemId, variantId: VariantId): MenuAvailability {
    return this.changing(itemId, dish => dish.variantSoldOut(variantId));
  }

  variantAvailable(itemId: ItemId, variantId: VariantId): MenuAvailability {
    return this.changing(itemId, dish => dish.variantAvailable(variantId));
  }

  isSoldOut(itemId: ItemId): boolean {
    return this.dish(itemId)?.isSoldOut() ?? false;
  }

  hasSoldOut(itemId: ItemId, variantId: VariantId): boolean {
    return this.dish(itemId)?.hasSoldOut(variantId) ?? false;
  }

  private changing(itemId: ItemId, change: (dish: DishAvailability) => DishAvailability): MenuAvailability {
    return new MenuAvailability(this._dishes.map(dish => dish.isOf(itemId) ? change(dish) : dish));
  }

  private dish(itemId: ItemId): DishAvailability | undefined {
    return this._dishes.find(dish => dish.isOf(itemId));
  }
}
