export class PaymentsUnreachableError extends Error {
  constructor() {
    super('Payments are unreachable');
    this.name = 'PaymentsUnreachableError';
  }
}
