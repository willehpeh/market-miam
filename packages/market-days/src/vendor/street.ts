import { EmptyValueError } from '@market-miam/common';

export class Street {
  private readonly _street: string;

  constructor(street: string) {
    const trimmed = street.trim();
    if (trimmed.length === 0) {
      throw new EmptyValueError('Street cannot be empty');
    }
    this._street = trimmed;
  }

  value(): string {
    return this._street;
  }
}
