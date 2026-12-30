import { DishId } from './dish-id';
import { VariantId } from './variant-id';

export type ChoiceSnapshot = {
  dishId: string;
  variantId?: string;
};

export class Choice {
  constructor(
    private readonly dish: DishId,
    private readonly variant: VariantId | undefined,
  ) {}

  static from({ dishId, variantId }: ChoiceSnapshot): Choice {
    return new Choice(new DishId(dishId), variantId === undefined ? undefined : new VariantId(variantId));
  }

  equals(other: Choice): boolean {
    return this.dish.equals(other.dish) && this.variant?.value() === other.variant?.value();
  }

  isOfDish(dish: DishId): boolean {
    return this.dish.equals(dish);
  }

  snapshot(): ChoiceSnapshot {
    return {
      dishId: this.dish.value(),
      ...(this.variant === undefined ? {} : { variantId: this.variant.value() }),
    };
  }
}
