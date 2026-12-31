import { Clock, Instant, Option } from '@market-miam/common';
import { context } from '@opentelemetry/api';
import { getRPCMetadata } from '@opentelemetry/core';
import { StorefrontAnswer, Storefronts } from './storefronts';

const SECONDS_CACHED = 30;

type CachedAnswer = { answer: Promise<Option<StorefrontAnswer>>; until: Instant };

export class StorefrontCache implements Storefronts {
  private readonly cached = new Map<string, CachedAnswer>();

  constructor(
    private readonly storefronts: Storefronts,
    private readonly clock: Clock,
  ) {}

  at(subdomain: string): Promise<Option<StorefrontAnswer>> {
    const now = this.clock.now();
    const asRegistered = subdomain.toLowerCase();
    const cached = this.cached.get(asRegistered);
    const hit = cached !== undefined && now.isBefore(cached.until);
    getRPCMetadata(context.active())?.span.setAttribute('cache.hit', hit);
    return hit ? cached.answer : this.computedAt(asRegistered, now);
  }

  private computedAt(subdomain: string, now: Instant): Promise<Option<StorefrontAnswer>> {
    const answer = this.storefronts.at(subdomain);
    this.cached.set(subdomain, { answer, until: now.plusMinutes(SECONDS_CACHED / 60) });
    return answer.then(
      (storefront) => {
        const published = storefront.map(({ status }) => status === 'published').orElse(() => false);
        if (!published) {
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
