import { LiableForVat } from './liable-for-vat';
import { UndeclaredVatRegime } from './undeclared-vat-regime';
import { VatRegime } from './vat-regime';

export class VatRegimes {
  static from(declared: string | undefined): VatRegime {
    return declared === undefined ? new UndeclaredVatRegime() : new LiableForVat();
  }
}
