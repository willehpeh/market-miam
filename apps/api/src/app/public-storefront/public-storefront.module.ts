import { Module } from '@nestjs/common';
import { ClockModule } from '../clock.module';
import { PublicStorefrontController } from './public-storefront.controller';
import { QueriedStorefronts } from './queried-storefronts';
import { Storefronts } from './storefronts';

@Module({
  imports: [ClockModule],
  controllers: [PublicStorefrontController],
  providers: [QueriedStorefronts, { provide: Storefronts, useExisting: QueriedStorefronts }],
})
export class PublicStorefrontModule {}
