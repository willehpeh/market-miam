import { Choice } from './choice';
import { DishId } from './dish-id';
import { OrderLine } from './order-line';
import { SoldOut, SoldOutSnapshot } from './sold-out';
import { VariantId } from './variant-id';

export class SoldOutVariant implements SoldOut {
  private readonly choice: Choice;

  constructor(dish: DishId, variant: VariantId) {
    this.choice = new Choice(dish, variant);
  }

  isOn(line: OrderLine): boolean {
    return line.isOf(this.choice);
  }

  namedOn(line: OrderLine): SoldOutSnapshot {
    return line.soldOutFormat();
  }
}
