export class TooManyAttemptsError extends Error {
  constructor(readonly secondsToWait: number) {
    super(`Too many attempts: try again in ${secondsToWait} seconds`);
    this.name = 'TooManyAttemptsError';
  }
}
