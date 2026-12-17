import { NonEmptyText } from '@market-miam/common';

export class KeyName {
  private readonly subject: NonEmptyText;

  constructor(
    subject: string,
    private readonly scope?: string,
  ) {
    this.subject = new NonEmptyText(subject);
  }

  value(): string {
    return this.scope ? `${this.subject.value()}:${this.scope}` : this.subject.value();
  }
}
