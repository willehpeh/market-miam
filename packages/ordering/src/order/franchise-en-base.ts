import { VatRegime } from './vat-regime';

export class FranchiseEnBase implements VatRegime {
  takesOrders(): boolean {
    return true;
  }
}
