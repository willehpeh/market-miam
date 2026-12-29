export class LineageNotOpenError extends Error {
  constructor() {
    super('No lineage is open to continue for an operator');
    this.name = 'LineageNotOpenError';
  }
}
