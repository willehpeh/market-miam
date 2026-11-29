export class VendorNotVerifiedError extends Error {
  constructor() {
    super('No vendor was verified for this route: it takes @CurrentVendor() without JwtAuthGuard');
    this.name = 'VendorNotVerifiedError';
  }
}
