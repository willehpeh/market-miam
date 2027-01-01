import { ROOT_CONTEXT, SpanKind, context, trace } from '@opentelemetry/api';
import { RPCType, setRPCMetadata } from '@opentelemetry/core';
import { Option, Some } from '@market-miam/common';
import { FakeClock } from '../testing/fake-clock';
import { registerSpanCapture } from '../testing/span-capture';
import { FakeStorefronts } from './fake-storefronts';
import { StorefrontCache } from './storefront-cache';
import { published } from './published-storefront.builder';
import { StorefrontAnswer, Storefronts } from './storefronts';

class SpyStorefronts implements Storefronts {
  private asked = 0;

  constructor(private readonly storefronts: Storefronts) {}

  at(subdomain: string): Promise<Option<StorefrontAnswer>> {
    this.asked += 1;
    return this.storefronts.at(subdomain);
  }

  timesAsked(): number {
    return this.asked;
  }
}

describe('StorefrontCache', () => {
  let clock: FakeClock;
  let storefronts: FakeStorefronts;
  let cache: StorefrontCache;

  beforeEach(() => {
    clock = new FakeClock('2026-12-23T10:00:00.000Z');
    storefronts = new FakeStorefronts();
    cache = new StorefrontCache(storefronts, clock);
  });

  it('answers a published storefront read again within 30 seconds as it first did, whatever has changed since', async () => {
    storefronts.shows('chez-rose', published('Chez Rose'));
    await cache.at('chez-rose');

    storefronts.shows('chez-rose', published('Chez Rosa'));
    clock.moveTo('2026-12-23T10:00:29.999Z');

    expect(await cache.at('chez-rose')).toEqual(new Some(published('Chez Rose')));
  });

  it('answers the stall as it is now once 30 seconds have passed', async () => {
    storefronts.shows('chez-rose', published('Chez Rose'));
    await cache.at('chez-rose');

    storefronts.shows('chez-rose', published('Chez Rosa'));
    clock.moveTo('2026-12-23T10:00:30.000Z');

    expect(await cache.at('chez-rose')).toEqual(new Some(published('Chez Rosa')));
  });

  it('does not cache a storefront not yet published: read again at once, it answers as it is now', async () => {
    storefronts.shows('chez-rose', { status: 'coming-soon', name: 'Chez Rose' });
    await cache.at('chez-rose');

    storefronts.shows('chez-rose', published('Chez Rose'));

    expect(await cache.at('chez-rose')).toEqual(new Some(published('Chez Rose')));
  });

  it('answers an unknown subdomain as no storefront, beside one that shows a storefront', async () => {
    storefronts.shows('chez-leon', published('Chez Léon'));

    const answer = cache.at('chez-rose').then((storefront) => storefront.orElse(() => 'no storefront'));

    await expect(answer).resolves.toBe('no storefront');
  });

  it('does not cache an unknown subdomain', async () => {
    await cache.at('chez-rose');

    storefronts.shows('chez-rose', published('Chez Rose'));

    expect(await cache.at('chez-rose')).toEqual(new Some(published('Chez Rose')));
  });

  it('caches each subdomain’s answer on its own', async () => {
    storefronts.shows('chez-rose', published('Chez Rose'));
    storefronts.shows('chez-leon', published('Chez Léon'));
    await cache.at('chez-rose');

    expect(await cache.at('chez-leon')).toEqual(new Some(published('Chez Léon')));
  });

  it('answers from the same cache entry whatever the letter case a subdomain is read in', async () => {
    storefronts.shows('chez-rose', published('Chez Rose'));
    await cache.at('chez-rose');

    storefronts.shows('chez-rose', published('Chez Rosa'));

    expect(await cache.at('Chez-Rose')).toEqual(new Some(published('Chez Rose')));
  });

  it('shares one computation between reads arriving while an answer is computed', async () => {
    const computing = new SpyStorefronts(storefronts);
    const sharing = new StorefrontCache(computing, clock);
    storefronts.shows('chez-rose', published('Chez Rose'));

    const answers = await Promise.all([sharing.at('chez-rose'), sharing.at('chez-rose')]);

    expect(answers).toEqual([new Some(published('Chez Rose')), new Some(published('Chez Rose'))]);
    expect(computing.timesAsked()).toBe(1);
  });

  it('does not cache a computation that fails: the reads waiting on it fail, and the next read computes afresh', async () => {
    storefronts.shows('chez-rose', published('Chez Rose'));
    storefronts.goUnreachable();
    const failed = await Promise.allSettled([cache.at('chez-rose'), cache.at('chez-rose')]);

    storefronts.comeBack();

    expect(failed.map(({ status }) => status)).toEqual(['rejected', 'rejected']);
    await expect(cache.at('chez-rose')).resolves.toEqual(new Some(published('Chez Rose')));
  });

  describe('on a request’s span', () => {
    const spans = registerSpanCapture();
    const cacheHits = () => spans.getFinishedSpans().map((span) => span.attributes['cache.hit']);
    const requested = async (subdomain: string) => {
      const span = trace.getTracer('api').startSpan('GET', { kind: SpanKind.SERVER });
      await context.with(setRPCMetadata(trace.setSpan(ROOT_CONTEXT, span), { type: RPCType.HTTP, span }), () => cache.at(subdomain));
      span.end();
    };

    beforeEach(() => spans.reset());

    it('says no cache hit when the read computes the answer', async () => {
      storefronts.shows('chez-rose', published('Chez Rose'));

      await requested('chez-rose');

      expect(cacheHits()).toEqual([false]);
    });

    it('says a cache hit when the read is answered from the cache', async () => {
      storefronts.shows('chez-rose', published('Chez Rose'));
      await requested('chez-rose');

      await requested('chez-rose');

      expect(cacheHits()).toEqual([false, true]);
    });

    it('says a cache hit when the read waited on another read’s computation', async () => {
      storefronts.shows('chez-rose', published('Chez Rose'));

      await Promise.all([requested('chez-rose'), requested('chez-rose')]);

      expect(cacheHits()).toEqual(expect.arrayContaining([false, true]));
    });
  });
});
