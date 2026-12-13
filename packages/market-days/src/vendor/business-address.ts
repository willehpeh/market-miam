import { EmptyValueError } from '@market-miam/common';
import { PostalCode, Town } from '../market';

export class BusinessAddress {
  private readonly _street: string;
  private readonly _postcode: PostalCode;
  private readonly _town: Town;

  constructor(street: string, postcode: string, town: string) {
    const trimmed = street.trim();
    if (trimmed.length === 0) {
      throw new EmptyValueError('Business address cannot be empty');
    }
    this._street = trimmed;
    this._postcode = new PostalCode(postcode);
    this._town = new Town(town);
  }

  recorded(): { street: string; postcode: string; town: string } {
    return { street: this._street, postcode: this._postcode.value(), town: this._town.value() };
  }
}
