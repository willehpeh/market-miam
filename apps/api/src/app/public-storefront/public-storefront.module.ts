import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Clock } from '@market-miam/common';
import { ClockModule } from '../clock.module';
import { PublicStorefrontController } from './public-storefront.controller';
import { QueriedStorefronts } from './queried-storefronts';
import { Storefronts } from './storefronts';
import { storefrontsFor } from './storefronts.factory';

@Module({
  imports: [ClockModule],
  controllers: [PublicStorefrontController],
  providers: [
    QueriedStorefronts,
    { provide: Storefronts, useFactory: storefrontsFor, inject: [ConfigService, QueriedStorefronts, Clock] },
  ],
})
export class PublicStorefrontModule {}
