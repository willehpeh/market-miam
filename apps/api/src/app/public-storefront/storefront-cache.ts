import { Clock } from '@market-miam/common';
import { StorefrontAnswer, Storefronts } from './storefronts';

export class StorefrontCache implements Storefronts {
  private readonly cached = new Map<string, Promise<StorefrontAnswer | undefined>>();

  constructor(
    private readonly storefronts: Storefronts,
    private readonly clock: Clock,
  ) {}

  at(subdomain: string): Promise<StorefrontAnswer | undefined> {
    const answer = this.cached.get(subdomain) ?? this.storefronts.at(subdomain);
    this.cached.set(subdomain, answer);
    return answer;
  }
}
