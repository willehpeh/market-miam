import { BasketLine } from './basket-line';
import { BasketRefusedError } from './basket-refused.error';
import { DishPricing } from './dish-pricing';
import { OrderLine } from './order-line';
import { VatRate } from '@market-miam/shared-kernel';

export interface DishOnMenu {
  isOnSale(line: BasketLine): boolean;
  lineFor(line: BasketLine): OrderLine;
}

export class DishOnSale implements DishOnMenu {
  constructor(
    private readonly name: string,
    private readonly pricing: DishPricing,
    private readonly vatRate?: VatRate,
  ) {}

  isOnSale(line: BasketLine): boolean {
    return this.pricing.offers(line);
  }

  lineFor(line: BasketLine): OrderLine {
    return this.pricing.lineFor(line, this.name, this.vatRate);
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
