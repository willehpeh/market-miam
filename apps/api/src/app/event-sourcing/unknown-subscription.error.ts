export class UnknownSubscriptionError extends Error {
  constructor(name: string) {
    super(`No subscription '${name}' to rebuild`);
    this.name = 'UnknownSubscriptionError';
  }
}
