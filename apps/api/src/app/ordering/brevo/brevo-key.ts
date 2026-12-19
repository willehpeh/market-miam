export class BrevoKey {
  constructor(private readonly key: string) {}

  header(): Record<string, string> {
    return { 'api-key': this.key };
  }
}
