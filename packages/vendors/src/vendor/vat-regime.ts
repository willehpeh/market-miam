import { DomainError } from '@market-miam/common';
import { Siret } from './siret';
import { VatNumber } from './vat-number';

export class InvalidVatRegimeError extends DomainError {
  override readonly name = 'InvalidVatRegimeError';

  constructor() {
    super('TVA regime must be assujetti or franchise');
  }
}

export class MissingVatNumberError extends DomainError {
  override readonly name = 'MissingVatNumberError';

  constructor() {
    super('A vendor charging TVA must give a TVA number');
  }
}

export class VatRegime {

  private static readonly REGIMES = ['assujetti', 'franchise'];

  private readonly _regime: string;

  constructor(regime: string) {
    if (!VatRegime.REGIMES.includes(regime)) {
      throw new InvalidVatRegimeError();
    }
    this._regime = regime;
  }

  value(): string {
    return this._regime;
  }

  // Under the franchise en base (art. 293 B du CGI) there is no TVA number to publish.
  published(vatNumber: string | null, siret: Siret): string | null {
    if (this._regime === 'franchise') {
      return null;
    }
    if (vatNumber === null) {
      throw new MissingVatNumberError();
    }
    return new VatNumber(vatNumber, siret).value();
  }
}
