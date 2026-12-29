export class AmbiguousKeyNameError extends Error {
  constructor(subject: string) {
    super(`The key subject "${subject}" contains a colon, which would read as a scoped name`);
    this.name = 'AmbiguousKeyNameError';
  }
}
