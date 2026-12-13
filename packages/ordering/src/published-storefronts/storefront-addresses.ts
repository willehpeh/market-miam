import { Url } from '@market-miam/common';
import { Subdomain } from './subdomain';

export class StorefrontAddresses {
  constructor(private readonly homePattern: string) {}

  home(subdomain: Subdomain): Url {
    return this.pageAt(subdomain, '/');
  }

  basketAt(subdomain: Subdomain): Url {
    return this.pageAt(subdomain, '/panier');
  }

  orderPageAt(subdomain: Subdomain): Url {
    return this.pageAt(subdomain, '/commande');
  }

  private pageAt(subdomain: Subdomain, path: string): Url {
    const address = new URL(this.homePattern.replace('{subdomain}', subdomain.value()));
    address.pathname = path;
    return new Url(address.toString());
  }
}
