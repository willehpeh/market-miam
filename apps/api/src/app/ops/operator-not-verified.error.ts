export class OperatorNotVerifiedError extends Error {
  constructor() {
    super('No operator was verified for this route: it runs the operator lineage without OperatorAuthGuard');
    this.name = 'OperatorNotVerifiedError';
  }
}
