import { EmptyValueError } from '@market-miam/common';
import { PostalCode } from '../market';

export class BusinessAddress {
  private readonly _street: string;
  private readonly _postcode: PostalCode;

  constructor(street: string, postcode: string, private readonly _town: string) {
    const trimmed = street.trim();
    if (trimmed.length === 0) {
      throw new EmptyValueError('Business address cannot be empty');
    }
    this._street = trimmed;
    this._postcode = new PostalCode(postcode);
    if (_town.trim().length === 0) {
      throw new EmptyValueError('Town cannot be empty');
    }
  }

  recorded(): { street: string; postcode: string; town: string } {
    return { street: this._street, postcode: this._postcode.value(), town: this._town };
  }
}
