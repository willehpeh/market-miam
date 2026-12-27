export class VendorAccountRequestRefusedError extends Error {
  override readonly name = 'VendorAccountRequestRefusedError';

  constructor() {
    super('The identity provider refused the request');
  }
}
