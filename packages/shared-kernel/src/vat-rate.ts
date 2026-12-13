import { DomainError } from '@market-miam/common';

export class InvalidVatRateError extends DomainError {
  override readonly name = 'InvalidVatRateError';

  constructor(points: number) {
    super(`A VAT rate runs from 0 to 20 %, with one decimal at most: ${ points } basis points is not one`);
  }
}

export class VatRate {
  private constructor(private readonly points: number) {}

  static fromBasisPoints(points: number): VatRate {
    if (points < 0 || points > 2000 || points % 10 !== 0) {
      throw new InvalidVatRateError(points);
    }
    return new VatRate(points);
  }

  basisPoints(): number {
    return this.points;
  }

  includedIn(ttc: number): number {
    return Math.round((ttc * this.points) / (10_000 + this.points));
  }
}
