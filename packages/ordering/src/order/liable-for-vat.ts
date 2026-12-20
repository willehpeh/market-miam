import { VatRegime } from './vat-regime';

export class LiableForVat implements VatRegime {
  takesOrders(): boolean {
    return true;
  }
}
