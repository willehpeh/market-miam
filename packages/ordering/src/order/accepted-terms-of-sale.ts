import { TermsOfSaleNotAcceptedError } from './terms-of-sale-not-accepted.error';

const SHA_256 = /^[0-9a-f]{64}$/;

export class AcceptedTermsOfSale {
  constructor(private readonly hash: string) {
    if (!SHA_256.test(hash)) {
      throw new TermsOfSaleNotAcceptedError();
    }
  }

  value(): string {
    return this.hash;
  }
}
