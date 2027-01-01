import { isSiret } from './siret';

const FRENCH_VAT_NUMBER = /^FR[0-9A-Z]{2}\d{9}$/;

export class VatNumber {
  private readonly number: string;

  constructor(typed: string) {
    this.number = typed.replace(/\s/g, '').toUpperCase().slice(0, 13);
  }

  static computedFrom(siret: string): VatNumber {
    if (!isSiret(siret)) {
      return new VatNumber('');
    }
    const siren = VatNumber.sirenOf(siret);
    const key = (12 + 3 * (Number(siren) % 97)) % 97;
    return new VatNumber(`FR${String(key).padStart(2, '0')}${siren}`);
  }

  private static sirenOf(siret: string): string {
    return siret.replace(/\s/g, '').slice(0, 9);
  }

  isOf(siret: string): boolean {
    return FRENCH_VAT_NUMBER.test(this.number) && this.number.endsWith(VatNumber.sirenOf(siret));
  }

  isComputedFrom(siret: string): boolean {
    return this.number === VatNumber.computedFrom(siret).number;
  }

  grouped(): string {
    return [this.number.slice(0, 2), this.number.slice(2, 4), this.number.slice(4)].filter((group) => group !== '').join(' ');
  }

  value(): string {
    return this.number;
  }
}
