import { Option } from '@market-miam/common';
import { StorefrontAnswer, Storefronts } from './storefronts';

export class FakeStorefronts implements Storefronts {
  private readonly shown = new Map<string, StorefrontAnswer>();
  private reachable = true;

  goUnreachable(): void {
    this.reachable = false;
  }

  comeBack(): void {
    this.reachable = true;
  }

  shows(subdomain: string, storefront: StorefrontAnswer): void {
    this.shown.set(subdomain.toLowerCase(), storefront);
  }

  at(subdomain: string): Promise<Option<StorefrontAnswer>> {
    return this.reachable ? Promise.resolve(Option.of(this.shown.get(subdomain.toLowerCase()))) : Promise.reject(new Error('unreachable'));
  }
}
