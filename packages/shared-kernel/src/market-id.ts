import { NonEmptyText } from '@market-miam/common';

export class MarketId {
  private readonly _value: NonEmptyText;

  constructor(value: string) {
    this._value = new NonEmptyText(value);
  }

  value(): string {
    return this._value.value();
  }

  equals(other: MarketId): boolean {
    return this.value() === other.value();
  }
}
