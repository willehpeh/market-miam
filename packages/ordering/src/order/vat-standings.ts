import { FranchiseEnBase } from './franchise-en-base';
import { LiableForVat } from './liable-for-vat';
import { UndeclaredVatRegime } from './undeclared-vat-regime';
import { VatStanding } from './vat-standing';

export class VatStandings {
  static from(declared: string | undefined, usualRateSet: boolean): VatStanding {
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
