import { DomainError } from '@market-miam/common';

export class InvalidVatRegimeError extends DomainError {
  override readonly name = 'InvalidVatRegimeError';

  constructor() {
    super('TVA regime must be assujetti or franchise');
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
  published(vatNumber: string | null): string | null {
    return this._regime === 'franchise' ? null : vatNumber;
  }
}
