import { PostalCode, Town } from '../market';
import { Street } from './street';

export class BusinessAddress {
  private readonly _street: Street;
  private readonly _postcode: PostalCode;
  private readonly _town: Town;

  constructor(street: string, postcode: string, town: string) {
    this._street = new Street(street);
    this._postcode = new PostalCode(postcode);
    this._town = new Town(town);
  }

  recorded(): { street: string; postcode: string; town: string } {
    return { street: this._street.value(), postcode: this._postcode.value(), town: this._town.value() };
  }
}
