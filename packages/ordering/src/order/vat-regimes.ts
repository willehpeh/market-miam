import { FranchiseEnBase } from './franchise-en-base';
import { LiableForVat } from './liable-for-vat';
import { UndeclaredVatRegime } from './undeclared-vat-regime';
import { VatRegime } from './vat-regime';

export class VatRegimes {
  static from(declared: string | undefined, usualRateSet: boolean): VatRegime {
    switch (declared) {
      case undefined:
        return new UndeclaredVatRegime();
      case 'franchise':
        return new FranchiseEnBase();
      default:
        return new LiableForVat(usualRateSet);
    }
  }
}
