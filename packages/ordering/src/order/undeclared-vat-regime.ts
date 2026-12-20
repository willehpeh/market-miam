import { OrderLine } from './order-line';
import { VatRegime } from './vat-regime';

export class UndeclaredVatRegime implements VatRegime {
  takesOrders(): boolean {
    return false;
  }

  rated(line: OrderLine): OrderLine {
    return line;
  }
}
