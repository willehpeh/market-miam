import { Clock, Instant } from '@market-miam/common';
import { context } from '@opentelemetry/api';
import { getRPCMetadata } from '@opentelemetry/core';
import { StorefrontAnswer, Storefronts } from './storefronts';

const SECONDS_CACHED = 30;

type CachedAnswer = { answer: Promise<StorefrontAnswer | undefined>; until: Instant };

export class StorefrontCache implements Storefronts {
  private readonly cached = new Map<string, CachedAnswer>();

  constructor(
    private readonly storefronts: Storefronts,
    private readonly clock: Clock,
  ) {}

  at(subdomain: string): Promise<StorefrontAnswer | undefined> {
    const now = this.clock.now();
    const asRegistered = subdomain.toLowerCase();
    const cached = this.cached.get(asRegistered);
    const hit = cached !== undefined && now.isBefore(cached.until);
    getRPCMetadata(context.active())?.span.setAttribute('cache.hit', hit);
    return hit ? cached.answer : this.computedAt(asRegistered, now);
  }

  private computedAt(subdomain: string, now: Instant): Promise<StorefrontAnswer | undefined> {
    const answer = this.storefronts.at(subdomain);
    this.cached.set(subdomain, { answer, until: now.plusMinutes(SECONDS_CACHED / 60) });
    return answer.then(
      (storefront) => {
        if (storefront?.status !== 'published') {
          this.cached.delete(subdomain);
        }
        return storefront;
      },
      (failure) => {
        this.cached.delete(subdomain);
        throw failure;
      },
    );
  }
}
