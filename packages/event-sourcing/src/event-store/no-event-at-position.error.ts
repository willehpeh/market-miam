export class NoEventAtPositionError extends Error {
  constructor(position: number) {
    super(`The log holds no event at position ${position}`);
    this.name = 'NoEventAtPositionError';
  }
}
