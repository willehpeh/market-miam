import { ItemId, VariantId } from '../catalogue';
import { DishAvailability } from './dish-availability';
import { Menu } from './menu';

export class MenuAvailability {
  constructor(private readonly _dishes: DishAvailability[] = []) {}

  onMenu(menu: Menu): MenuAvailability {
    return new MenuAvailability(menu.value().map(itemId => this.ofDish(new ItemId(itemId))));
  }

  markedSoldOut(itemId: ItemId): MenuAvailability {
    return this.changing(itemId, dish => dish.markedSoldOut());
  }

  markedAvailable(itemId: ItemId): MenuAvailability {
    return this.changing(itemId, dish => dish.markedAvailable());
  }

  markedVariantSoldOut(itemId: ItemId, variantId: VariantId): MenuAvailability {
    return this.changing(itemId, dish => dish.markedVariantSoldOut(variantId));
  }

  markedVariantAvailable(itemId: ItemId, variantId: VariantId): MenuAvailability {
    return this.changing(itemId, dish => dish.markedVariantAvailable(variantId));
  }

  ofDish(itemId: ItemId): DishAvailability {
    return this._dishes.find(dish => dish.isOf(itemId)) ?? new DishAvailability(itemId);
  }

  private changing(itemId: ItemId, change: (dish: DishAvailability) => DishAvailability): MenuAvailability {
    return new MenuAvailability(this._dishes.map(dish => dish.isOf(itemId) ? change(dish) : dish));
  }
}
