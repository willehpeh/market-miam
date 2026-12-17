import { NonEmptyText } from '@market-miam/common';

export class KeyName {
  private readonly subject: NonEmptyText;
  private readonly scope?: NonEmptyText;

  constructor(subject: string, scope?: string) {
    this.subject = new NonEmptyText(subject);
    this.scope = scope === undefined ? undefined : new NonEmptyText(scope);
  }

  value(): string {
    return this.scope ? `${this.subject.value()}:${this.scope.value()}` : this.subject.value();
  }
}
