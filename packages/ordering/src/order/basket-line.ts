import { Choice, ChoiceSnapshot } from './choice';
import { DishId } from './dish-id';

export type BasketLineSnapshot = ChoiceSnapshot & {
  quantity: number;
};

export class BasketLine {
  constructor(
    private readonly chosen: Choice,
    private readonly quantity: number,
  ) {}

  static from({ quantity, ...choice }: BasketLineSnapshot): BasketLine {
    return new BasketLine(Choice.from(choice), quantity);
  }

  isOf(choice: Choice): boolean {
    return this.chosen.equals(choice);
  }

  isOfDish(dish: DishId): boolean {
    return this.chosen.isOfDish(dish);
  }

  costAt(unitPrice: number): number {
    return unitPrice * this.quantity;
  }

  snapshot(): BasketLineSnapshot {
    return { ...this.chosen.snapshot(), quantity: this.quantity };
  }
}
