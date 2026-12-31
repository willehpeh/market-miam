import { ConfigService } from '@nestjs/config';
import { Some } from '@market-miam/common';
import { FakeClock } from '../testing/fake-clock';
import { FakeStorefronts } from './fake-storefronts';
import { published } from './published-storefront.builder';
import { storefrontsFor } from './storefronts.factory';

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
    expect(await readAgainAtOnceAfterAChange('development')).toEqual(new Some(published('Chez Rosa')));
  });

  it.each(['production', 'test', undefined])('caches when NODE_ENV is %j: a storefront read again at once answers as it first did', async (nodeEnv) => {
    expect(await readAgainAtOnceAfterAChange(nodeEnv)).toEqual(new Some(published('Chez Rose')));
  });
});
