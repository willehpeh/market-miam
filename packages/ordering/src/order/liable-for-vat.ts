import { VatRegime } from './vat-regime';

export class LiableForVat implements VatRegime {
  constructor(private readonly usualRateSet: boolean) {}

  takesOrders(): boolean {
    return this.usualRateSet;
  }
}
