import { Url } from '@market-miam/common';
import { Subdomain } from './subdomain';

export class StorefrontAddresses {
  constructor(private readonly homePattern: string) {}

  basketAt(subdomain: Subdomain): Url {
    const address = new URL(this.homePattern.replace('{subdomain}', subdomain.value()));
    address.pathname = '/panier';
    return new Url(address.toString());
  }
}
