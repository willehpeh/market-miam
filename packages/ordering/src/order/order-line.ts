import { VatRate } from '@market-miam/shared-kernel';
import { BasketLine, BasketLineSnapshot } from './basket-line';
import { Choice } from './choice';
import { DishId } from './dish-id';
import { SoldOutSnapshot } from './sold-out';

export type OrderLineSnapshot = BasketLineSnapshot & {
  name: string;
  variant?: string;
  unitPrice: number;
  vatBasisPoints?: number;
};

export class OrderLine {
  constructor(
    private readonly line: BasketLine,
    private readonly name: string,
    private readonly variant: string | undefined,
    private readonly unitPrice: number,
    private readonly vatRate: VatRate | undefined,
  ) {}

  static from({ name, variant, unitPrice, vatBasisPoints, ...line }: OrderLineSnapshot): OrderLine {
    return new OrderLine(
      BasketLine.from(line),
      name,
      variant,
      unitPrice,
      vatBasisPoints === undefined ? undefined : VatRate.fromBasisPoints(vatBasisPoints),
    );
  }

  withoutVat(): OrderLine {
    return new OrderLine(this.line, this.name, this.variant, this.unitPrice, undefined);
  }

  total(): number {
    return this.line.costAt(this.unitPrice);
  }

  isOfDish(dish: DishId): boolean {
    return this.line.isOfDish(dish);
  }

  isOf(choice: Choice): boolean {
    return this.line.isOf(choice);
  }

  soldOutFormat(): SoldOutSnapshot {
    const { dishId, variantId } = this.line.snapshot();
    return { dishId, variantId, name: this.name, variant: this.variant };
  }

  soldOutDish(): SoldOutSnapshot {
    return { dishId: this.line.snapshot().dishId, name: this.name };
  }

  basketLine(): BasketLine {
    return this.line;
  }

  snapshot(): OrderLineSnapshot {
    return {
      ...this.line.snapshot(),
      name: this.name,
      ...(this.variant === undefined ? {} : { variant: this.variant }),
      unitPrice: this.unitPrice,
      ...(this.vatRate === undefined ? {} : { vatBasisPoints: this.vatRate.basisPoints() }),
    };
  }
}
