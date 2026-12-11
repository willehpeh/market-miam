import { BasketLine } from './basket-line';
import { BasketRefusedError } from './basket-refused.error';
import { DishPricing } from './dish-pricing';
import { OrderLine } from './order-line';
import { DishId } from './dish-id';
import { Variant } from './variant';
import { VatRate } from '@market-miam/shared-kernel';

export interface DishOnMenu {
  isOnSale(): boolean;
  lineFor(line: BasketLine): OrderLine;
}

export class DishOnSale implements DishOnMenu {
  constructor(
    private readonly name: string,
    private readonly pricing: DishPricing,
    private readonly vatRate?: VatRate,
  ) {}

  isOnSale(): boolean {
    return true;
  }

  lineFor(line: BasketLine): OrderLine {
    return new OrderLine(
      new DishId(line.dishId),
      line.variant === undefined ? undefined : new Variant(line.variant),
      line.quantity,
      this.name,
      this.pricing.unitPriceFor(line),
      this.vatRate,
    );
  }
}

export class SoldOutDish implements DishOnMenu {
  isOnSale(): boolean {
    return false;
  }

  lineFor(): OrderLine {
    throw new BasketRefusedError('sold-out');
  }
}
