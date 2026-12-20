import { OrderLine } from './order-line';
import { VatStanding } from './vat-standing';

export class UndeclaredVatRegime implements VatStanding {
  takesOrders(): boolean {
    return false;
  }

  rated(line: OrderLine): OrderLine {
    return line;
  }
}
