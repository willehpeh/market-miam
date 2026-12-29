export class DatabaseUnreachableError extends Error {
  constructor(cause: unknown) {
    super('The database gave no connection', { cause });
    this.name = 'DatabaseUnreachableError';
  }
}
