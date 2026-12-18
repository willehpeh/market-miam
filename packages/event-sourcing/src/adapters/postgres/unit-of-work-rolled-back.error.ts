export class UnitOfWorkRolledBackError extends Error {
  constructor(commandTag: string | null) {
    super(`The unit of work was rolled back: COMMIT returned ${commandTag}`);
    this.name = 'UnitOfWorkRolledBackError';
  }
}
