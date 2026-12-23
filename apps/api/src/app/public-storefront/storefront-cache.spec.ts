import { Clock } from '@market-miam/common';
import { FakeClock } from '../testing/fake-clock';

type Storefront = { status: string; name: string };

abstract class Storefronts {
  abstract at(subdomain: string): Promise<Storefront | undefined>;
}

class FakeStorefronts implements Storefronts {
  private readonly shown = new Map<string, Storefront>();

  shows(subdomain: string, storefront: Storefront): void {
    this.shown.set(subdomain, storefront);
  }

  at(subdomain: string): Promise<Storefront | undefined> {
    return Promise.resolve(this.shown.get(subdomain));
  }
}

class StorefrontCache {
  constructor(
    private readonly storefronts: Storefronts,
    private readonly clock: Clock,
  ) {}

  at(subdomain: string): Promise<Storefront | undefined> {
    return this.storefronts.at(subdomain);
  }
}

describe('StorefrontCache', () => {
  it('answers a published storefront read again within 30 seconds as it first did, whatever has changed since', async () => {
    const clock = new FakeClock('2026-12-23T10:00:00.000Z');
    const storefronts = new FakeStorefronts();
    const cache = new StorefrontCache(storefronts, clock);
    storefronts.shows('chez-rose', { status: 'published', name: 'Chez Rose' });
    await cache.at('chez-rose');

    storefronts.shows('chez-rose', { status: 'published', name: 'Chez Rosa' });
    clock.moveTo('2026-12-23T10:00:29.999Z');

    expect(await cache.at('chez-rose')).toEqual({ status: 'published', name: 'Chez Rose' });
  });
});
