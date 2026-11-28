import { InvalidTokenError, TokenVerifier, VerifiedVendor } from '@market-miam/auth';

export class FakeTokenVerifier implements TokenVerifier {
  private readonly vendors: Map<string, VerifiedVendor>;

  constructor(vendorsByToken: Record<string, VerifiedVendor>) {
    this.vendors = new Map(Object.entries(vendorsByToken));
  }

  verify(bearerToken: string): Promise<VerifiedVendor> {
    const vendor = this.vendors.get(bearerToken);
    return vendor ? Promise.resolve(vendor) : Promise.reject(new InvalidTokenError());
  }
}
