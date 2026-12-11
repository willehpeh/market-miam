import { DishId } from './dish-id';
import { Variant } from './variant';

export type BasketLineSnapshot = {
  dishId: string;
  variant?: string;
  quantity: number;
};

export class BasketLine {
  constructor(
    private readonly dish: DishId,
    private readonly chosenVariant: Variant | undefined,
    private readonly quantity: number,
  ) {}

  static from({ dishId, variant, quantity }: BasketLineSnapshot): BasketLine {
    return new BasketLine(new DishId(dishId), variant === undefined ? undefined : new Variant(variant), quantity);
  }

  dishId(): DishId {
    return this.dish;
  }

  variant(): Variant | undefined {
    return this.chosenVariant;
  }

  costAt(unitPrice: number): number {
    return unitPrice * this.quantity;
  }

  snapshot(): BasketLineSnapshot {
    return {
      dishId: this.dish.value(),
      ...(this.chosenVariant === undefined ? {} : { variant: this.chosenVariant.value() }),
      quantity: this.quantity,
    };
  }
}
