import { EmptyValueError } from '@market-miam/common';

export class BusinessAddress {
  private readonly _street: string;

  constructor(street: string, private readonly _postcode: string, private readonly _town: string) {
    const trimmed = street.trim();
    if (trimmed.length === 0) {
      throw new EmptyValueError('Business address cannot be empty');
    }
    this._street = trimmed;
  }

  recorded(): { street: string; postcode: string; town: string } {
    return { street: this._street, postcode: this._postcode, town: this._town };
  }
}
