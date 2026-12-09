export class TooManyCheckoutAttemptsError extends Error {
  constructor(readonly secondsToWait: number) {
    super(`Too many checkout attempts: try again in ${secondsToWait} seconds`);
    this.name = 'TooManyCheckoutAttemptsError';
  }
}
