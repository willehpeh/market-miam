export class OperatorEmailsUnreachableError extends Error {
  constructor() {
    super('Operator emails are unreachable');
    this.name = 'OperatorEmailsUnreachableError';
  }
}
