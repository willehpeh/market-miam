import { DishId } from './dish-id';
import { VariantId } from './variant-id';

export type BasketLineSnapshot = {
  dishId: string;
  variantId?: string;
  quantity: number;
};

export class BasketLine {
  constructor(
    private readonly dish: DishId,
    private readonly chosenVariant: VariantId | undefined,
    private readonly quantity: number,
  ) {}

  static from({ dishId, variantId, quantity }: BasketLineSnapshot): BasketLine {
    return new BasketLine(new DishId(dishId), variantId === undefined ? undefined : new VariantId(variantId), quantity);
  }

  dishId(): DishId {
    return this.dish;
  }

  variantId(): VariantId | undefined {
    return this.chosenVariant;
  }

  costAt(unitPrice: number): number {
    return unitPrice * this.quantity;
  }

  snapshot(): BasketLineSnapshot {
    return {
      dishId: this.dish.value(),
      ...(this.chosenVariant === undefined ? {} : { variantId: this.chosenVariant.value() }),
      quantity: this.quantity,
    };
  }
}
