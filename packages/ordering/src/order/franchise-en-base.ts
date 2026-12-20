import { OrderLine } from './order-line';
import { VatRegime } from './vat-regime';

export class FranchiseEnBase implements VatRegime {
  takesOrders(): boolean {
    return true;
  }

  rated(line: OrderLine): OrderLine {
    return line.withoutVat();
  }
}
