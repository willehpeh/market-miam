import { TokenVerifier } from './token-verifier';
import type { VerifiedVendor } from './verified-vendor';

export class StaticTokenVerifier implements TokenVerifier {
  constructor(private readonly vendor: VerifiedVendor) {}

  verify(): Promise<VerifiedVendor> {
    return Promise.resolve(this.vendor);
  }
}
