export class TooManyCheckoutAttemptsError extends Error {
  constructor(readonly secondsToWait: number) {
    super();
  }
}
