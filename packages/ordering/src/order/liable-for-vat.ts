import { OrderLine } from './order-line';
import { VatStanding } from './vat-standing';

export class LiableForVat implements VatStanding {
  constructor(private readonly usualRateSet: boolean) {}

  takesOrders(): boolean {
    return this.usualRateSet;
  }

  rated(line: OrderLine): OrderLine {
    return line;
  }
}
