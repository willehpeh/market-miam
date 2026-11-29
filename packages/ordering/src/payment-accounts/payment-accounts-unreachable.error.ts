export class PaymentAccountsUnreachableError extends Error {
  constructor() {
    super('The payment accounts are unreachable');
    this.name = 'PaymentAccountsUnreachableError';
  }
}
