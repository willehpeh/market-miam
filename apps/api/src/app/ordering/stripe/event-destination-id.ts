import { NonEmptyText } from '@market-miam/common';

export class EventDestinationId {
  private readonly _value: NonEmptyText;

  constructor(value: string) {
    this._value = new NonEmptyText(value);
  }

  value(): string {
    return this._value.value();
  }
}
