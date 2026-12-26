export class NotAnAmountInCentsError extends Error {
  constructor(cents: number) {
    super(`Not an amount in cents: ${cents}`);
    this.name = 'NotAnAmountInCentsError';
  }
}
