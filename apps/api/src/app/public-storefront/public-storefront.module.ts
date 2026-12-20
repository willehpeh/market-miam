import { Module } from '@nestjs/common';
import { ClockModule } from '../clock.module';
import { PublicStorefrontController } from './public-storefront.controller';

@Module({
  imports: [ClockModule],
  controllers: [PublicStorefrontController],
})
export class PublicStorefrontModule {}
