export class CustomerEmailsUnreachableError extends Error {
  constructor() {
    super('Customer emails are unreachable');
    this.name = 'CustomerEmailsUnreachableError';
  }
}
