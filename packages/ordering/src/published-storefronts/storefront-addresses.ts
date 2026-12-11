import { Url } from '@market-miam/common';

export class StorefrontAddresses {
  constructor(private readonly homePattern: string) {}

  basketAt(subdomain: string): Url {
    const address = new URL(this.homePattern.replace('{subdomain}', subdomain));
    address.pathname = '/panier';
    return new Url(address.toString());
  }
}
