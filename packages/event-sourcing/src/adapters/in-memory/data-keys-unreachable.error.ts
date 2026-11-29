export class DataKeysUnreachableError extends Error {
  constructor() {
    super('The data keys are unreachable');
    this.name = 'DataKeysUnreachableError';
  }
}
