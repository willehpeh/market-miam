import { InvalidAmountError } from './invalid-amount.error';

export class Amount {
  constructor(private readonly _cents: number) {
    if (!Number.isInteger(_cents) || _cents <= 0) {
      throw new InvalidAmountError();
    }
  }

  isCoveredBy(parts: Amount[]): boolean {
    return parts.reduce((total, part) => total + part._cents, 0) >= this._cents;
  }

  value(): number {
    return this._cents;
  }
}
