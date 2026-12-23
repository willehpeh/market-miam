import { Module } from '@nestjs/common';
import { Clock } from '@market-miam/common';
import { ClockModule } from '../clock.module';
import { PublicStorefrontController } from './public-storefront.controller';
import { QueriedStorefronts } from './queried-storefronts';
import { StorefrontCache } from './storefront-cache';
import { Storefronts } from './storefronts';

@Module({
  imports: [ClockModule],
  controllers: [PublicStorefrontController],
  providers: [
    QueriedStorefronts,
    { provide: Storefronts, useFactory: (queried: QueriedStorefronts, clock: Clock) => new StorefrontCache(queried, clock), inject: [QueriedStorefronts, Clock] },
  ],
})
export class PublicStorefrontModule {}
