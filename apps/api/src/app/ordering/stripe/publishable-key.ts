import { NonEmptyText } from '@market-miam/common';

export class PublishableKey {
  private readonly text: NonEmptyText;

  constructor(value: string) {
    this.text = new NonEmptyText(value);
  }

  value(): string {
    return this.text.value();
  }
}
