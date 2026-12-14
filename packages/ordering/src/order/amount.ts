import { InvalidAmountError } from './invalid-amount.error';

export class Amount {
  constructor(private readonly _cents: number) {
    if (!Number.isInteger(_cents) || _cents <= 0) {
      throw new InvalidAmountError();
    }
  }

  value(): number {
    return this._cents;
  }
}
