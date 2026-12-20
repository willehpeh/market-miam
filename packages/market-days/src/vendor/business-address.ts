import { PostalCode, Town } from '@market-miam/common';
import { Street } from './street';

export class BusinessAddress {
  private readonly _street: Street;
  private readonly _codePostal: PostalCode;
  private readonly _town: Town;

  constructor(street: string, codePostal: string, town: string) {
    this._street = new Street(street);
    this._codePostal = new PostalCode(codePostal);
    this._town = new Town(town);
  }

  recorded(): { street: string; codePostal: string; town: string } {
    return { street: this._street.value(), codePostal: this._codePostal.value(), town: this._town.value() };
  }
}
