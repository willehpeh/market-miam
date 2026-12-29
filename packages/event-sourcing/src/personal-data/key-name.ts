import { NonEmptyText } from '@market-miam/common';
import { AmbiguousKeyNameError } from './ambiguous-key-name.error';

const SEPARATOR = ':';

export class KeyName {
  static accepts(subject: string): boolean {
    return subject.trim().length > 0 && !subject.includes(SEPARATOR);
  }

  private readonly subject: NonEmptyText;
  private readonly scope?: NonEmptyText;

  constructor(subject: string, scope?: string) {
    if (subject.includes(SEPARATOR)) {
      throw new AmbiguousKeyNameError(subject);
    }
    this.subject = new NonEmptyText(subject);
    this.scope = scope === undefined ? undefined : new NonEmptyText(scope);
  }

  value(): string {
    return this.scope ? `${this.subject.value()}${SEPARATOR}${this.scope.value()}` : this.subject.value();
  }
}
