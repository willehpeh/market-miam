import { ConfigService } from '@nestjs/config';
import { Clock } from '@market-miam/common';
import { StorefrontCache } from './storefront-cache';
import { Storefronts } from './storefronts';

export function storefrontsFor(config: ConfigService, queried: Storefronts, clock: Clock): Storefronts {
  return config.get('NODE_ENV') === 'development' ? queried : new StorefrontCache(queried, clock);
}
