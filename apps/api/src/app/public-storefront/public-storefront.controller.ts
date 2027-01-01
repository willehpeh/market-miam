import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { StorefrontAnswer, Storefronts } from './storefronts';

@Controller('public/storefront')
export class PublicStorefrontController {
  constructor(private readonly storefronts: Storefronts) {}

  @Get(':subdomain')
  async view(@Param('subdomain') subdomain: string): Promise<StorefrontAnswer> {
    const storefront = await this.storefronts.at(subdomain);
    return storefront.orElse(() => { throw new NotFoundException(); });
  }
}
