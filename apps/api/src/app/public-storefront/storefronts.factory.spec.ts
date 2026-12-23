import { ConfigService } from '@nestjs/config';
import { Clock } from '@market-miam/common';
import { FakeClock } from '../testing/fake-clock';
import { FakeStorefronts } from './fake-storefronts';
import { published } from './published-storefront.builder';
import { StorefrontCache } from './storefront-cache';
import { Storefronts } from './storefronts';

function storefrontsFor(_: ConfigService, queried: Storefronts, clock: Clock): Storefronts {
  return new StorefrontCache(queried, clock);
}

describe('storefrontsFor', () => {
  const readAgainAtOnceAfterAChange = async (nodeEnv: string | undefined) => {
    const queried = new FakeStorefronts();
    const storefronts = storefrontsFor(new ConfigService({ NODE_ENV: nodeEnv }), queried, new FakeClock('2026-12-23T10:00:00.000Z'));
    queried.shows('chez-rose', published('Chez Rose'));
    await storefronts.at('chez-rose');
    queried.shows('chez-rose', published('Chez Rosa'));
    return storefronts.at('chez-rose');
  };

  it('caches nothing in development: a storefront read again at once answers as it is now', async () => {
    expect(await readAgainAtOnceAfterAChange('development')).toEqual(published('Chez Rosa'));
  });
});
