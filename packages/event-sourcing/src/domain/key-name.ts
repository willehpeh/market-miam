export class KeyName {
  constructor(
    private readonly subject: string,
    private readonly scope?: string,
  ) {}

  value(): string {
    return this.scope ? `${this.subject}:${this.scope}` : this.subject;
  }
}
