import { VatRegime } from './vat-regime';

export class UndeclaredVatRegime implements VatRegime {
  takesOrders(): boolean {
    return false;
  }
}
