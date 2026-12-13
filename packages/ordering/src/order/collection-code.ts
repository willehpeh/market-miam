import { MalformedCollectionCodeError } from './malformed-collection-code.error';

export class CollectionCode {
  constructor(private readonly _value: string) {
    if (!/^\d{6}$/.test(_value)) {
      throw new MalformedCollectionCodeError();
    }
  }

  value(): string {
    return this._value;
  }
}
