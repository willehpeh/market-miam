import { NonEmptyText } from '@market-miam/common';

export class SecretKey {
  readonly #value: NonEmptyText;

  constructor(value: string) {
    this.#value = new NonEmptyText(value);
  }

  authorization(): string {
    return `Bearer ${this.#value.value()}`;
  }
}
