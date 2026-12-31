import { DishId } from './dish-id';
import { OrderLine } from './order-line';
import { SoldOut, SoldOutSnapshot } from './sold-out';

export class SoldOutDish implements SoldOut {
  constructor(private readonly dish: DishId) {}

  isOn(line: OrderLine): boolean {
    return line.isOfDish(this.dish);
  }

  namedOn(line: OrderLine): SoldOutSnapshot {
    return line.soldOutDish();
  }
}
