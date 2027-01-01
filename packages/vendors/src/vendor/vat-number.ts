import { DomainError } from '@market-miam/common';
import { Siret } from './siret';

export class InvalidVatNumberError extends DomainError {
  override readonly name = 'InvalidVatNumberError';

  constructor() {
    super('TVA number must be FR, two letters or digits, then nine digits');
  }
}

export class VatNumberOfAnotherSirenError extends DomainError {
  override readonly name = 'VatNumberOfAnotherSirenError';

  constructor() {
    super('TVA number must end with the SIREN of the SIRET');
  }
}

export class VatNumber {
  private readonly _number: string;

  constructor(number: string, siret: Siret) {
    const typed = number.replace(/\s/g, '').toUpperCase();
    if (!/^FR[0-9A-Z]{2}\d{9}$/.test(typed)) {
      throw new InvalidVatNumberError();
    }
    if (!typed.endsWith(siret.siren())) {
      throw new VatNumberOfAnotherSirenError();
    }
    this._number = typed;
  }

  value(): string {
    return this._number;
  }
}
