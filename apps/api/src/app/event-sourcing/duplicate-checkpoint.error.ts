export class DuplicateCheckpointError extends Error {
  constructor(name: string) {
    super(`Duplicate checkpoint '${name}'`);
    this.name = 'DuplicateCheckpointError';
  }
}
