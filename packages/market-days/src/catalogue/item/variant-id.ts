import { NonEmptyText } from '@market-miam/common';

export class VariantId {
  private readonly _value: NonEmptyText;

  constructor(value: string) {
    this._value = new NonEmptyText(value);
  }

  equals(other: VariantId): boolean {
    return this.value() === other.value();
  }

  value(): string {
    return this._value.value();
  }
}
