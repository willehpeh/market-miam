import { FakeClock } from '../testing/fake-clock';
import { StorefrontCache } from './storefront-cache';
import { PublishedStorefront, StorefrontAnswer, Storefronts } from './storefronts';

class FakeStorefronts implements Storefronts {
  private readonly shown = new Map<string, StorefrontAnswer>();

  shows(subdomain: string, storefront: StorefrontAnswer): void {
    this.shown.set(subdomain, storefront);
  }

  at(subdomain: string): Promise<StorefrontAnswer | undefined> {
    return Promise.resolve(this.shown.get(subdomain));
  }
}

const published = (name: string): PublishedStorefront => ({
  status: 'published',
  name,
  description: '',
  phone: '',
  coverPhoto: null,
  items: [],
  cartePricesVisible: true,
  upcomingMarkets: [],
  editeur: null,
});

describe('StorefrontCache', () => {
  it('answers a published storefront read again within 30 seconds as it first did, whatever has changed since', async () => {
    const clock = new FakeClock('2026-12-23T10:00:00.000Z');
    const storefronts = new FakeStorefronts();
    const cache = new StorefrontCache(storefronts, clock);
    storefronts.shows('chez-rose', published('Chez Rose'));
    await cache.at('chez-rose');

    storefronts.shows('chez-rose', published('Chez Rosa'));
    clock.moveTo('2026-12-23T10:00:29.999Z');

    expect(await cache.at('chez-rose')).toEqual(published('Chez Rose'));
  });

  it('answers the stall as it is now once 30 seconds have passed', async () => {
    const clock = new FakeClock('2026-12-23T10:00:00.000Z');
    const storefronts = new FakeStorefronts();
    const cache = new StorefrontCache(storefronts, clock);
    storefronts.shows('chez-rose', published('Chez Rose'));
    await cache.at('chez-rose');

    storefronts.shows('chez-rose', published('Chez Rosa'));
    clock.moveTo('2026-12-23T10:00:30.000Z');

    expect(await cache.at('chez-rose')).toEqual(published('Chez Rosa'));
  });

  it('does not cache a storefront not yet published: read again at once, it answers as it is now', async () => {
    const clock = new FakeClock('2026-12-23T10:00:00.000Z');
    const storefronts = new FakeStorefronts();
    const cache = new StorefrontCache(storefronts, clock);
    storefronts.shows('chez-rose', { status: 'coming-soon', name: 'Chez Rose' });
    await cache.at('chez-rose');

    storefronts.shows('chez-rose', published('Chez Rose'));

    expect(await cache.at('chez-rose')).toEqual(published('Chez Rose'));
  });

  it('does not cache an unknown subdomain', async () => {
    const clock = new FakeClock('2026-12-23T10:00:00.000Z');
    const storefronts = new FakeStorefronts();
    const cache = new StorefrontCache(storefronts, clock);
    await cache.at('chez-rose');

    storefronts.shows('chez-rose', published('Chez Rose'));

    expect(await cache.at('chez-rose')).toEqual(published('Chez Rose'));
  });

  it('caches each subdomain’s answer on its own', async () => {
    const clock = new FakeClock('2026-12-23T10:00:00.000Z');
    const storefronts = new FakeStorefronts();
    const cache = new StorefrontCache(storefronts, clock);
    storefronts.shows('chez-rose', published('Chez Rose'));
    storefronts.shows('chez-leon', published('Chez Léon'));
    await cache.at('chez-rose');

    expect(await cache.at('chez-leon')).toEqual(published('Chez Léon'));
  });
});
