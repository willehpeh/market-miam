import { OrderLine } from './order-line';
import { VatStanding } from './vat-standing';

export class FranchiseEnBase implements VatStanding {
  takesOrders(): boolean {
    return true;
  }

  rated(line: OrderLine): OrderLine {
    return line.withoutVat();
  }
}
