export class AmbiguousKeyNameError extends Error {
  constructor(subject: string) {
    super(`The key subject "${subject}" holds a colon, which would read as a scoped name`);
    this.name = 'AmbiguousKeyNameError';
  }
}
