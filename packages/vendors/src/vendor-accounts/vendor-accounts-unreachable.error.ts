export class VendorAccountsUnreachableError extends Error {
  override readonly name = 'VendorAccountsUnreachableError';

  constructor() {
    super('The identity provider is unreachable');
  }
}
