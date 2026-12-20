import { OrderLine } from './order-line';
import { VatRegime } from './vat-regime';

export class LiableForVat implements VatRegime {
  constructor(private readonly usualRateSet: boolean) {}

  takesOrders(): boolean {
    return this.usualRateSet;
  }

  rated(line: OrderLine): OrderLine {
    return line;
  }
}
