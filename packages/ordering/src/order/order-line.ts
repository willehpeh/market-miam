import { VatRate } from '@market-miam/shared-kernel';
import { BasketLine } from './basket-line';
import { DishId } from './dish-id';
import { Variant } from './variant';

export type OrderLineSnapshot = BasketLine & {
  name: string;
  unitPrice: number;
  vatBasisPoints?: number;
};

export class OrderLine {
  constructor(
    private readonly dishId: DishId,
    private readonly variant: Variant | undefined,
    private readonly quantity: number,
    private readonly name: string,
    private readonly unitPrice: number,
    private readonly vatRate: VatRate | undefined,
  ) {}

  static from({ dishId, variant, quantity, name, unitPrice, vatBasisPoints }: OrderLineSnapshot): OrderLine {
    return new OrderLine(
      new DishId(dishId),
      variant === undefined ? undefined : new Variant(variant),
      quantity,
      name,
      unitPrice,
      vatBasisPoints === undefined ? undefined : VatRate.fromBasisPoints(vatBasisPoints),
    );
  }

  total(): number {
    return this.unitPrice * this.quantity;
  }

  basketLine(): BasketLine {
    return { dishId: this.dishId.value(), ...this.chosenVariant(), quantity: this.quantity };
  }

  snapshot(): OrderLineSnapshot {
    return {
      ...this.basketLine(),
      name: this.name,
      unitPrice: this.unitPrice,
      ...(this.vatRate === undefined ? {} : { vatBasisPoints: this.vatRate.basisPoints() }),
    };
  }

  private chosenVariant(): { variant?: string } {
    return this.variant === undefined ? {} : { variant: this.variant.value() };
  }
}
