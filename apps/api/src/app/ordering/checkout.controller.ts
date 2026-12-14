import { Body, Controller, HttpCode, HttpStatus, Param, Post, UseFilters, UseInterceptors } from '@nestjs/common';
import { z } from 'zod';
import { CommandGateway } from '@market-miam/event-sourcing';
import { StartCheckout } from '@market-miam/ordering';
import { shapeOf } from '../shape-of.pipe';
import { CheckoutAttemptsInterceptor } from './checkout-attempts.interceptor';
import { CheckoutRefusalFilter } from './checkout-refusal.filter';
import { NoStorefrontFilter } from './no-storefront.filter';
import { TooManyCheckoutAttemptsFilter } from './too-many-checkout-attempts.filter';

const CheckoutRequest = z.object({
  marketId: z.string(),
  basket: z.array(z.object({ dishId: z.string(), variant: z.string().optional(), quantity: z.number().int() })),
  acceptedTermsOfSale: z.string(),
  customerName: z.string().optional(),
});

@Controller('public/storefront')
@UseFilters(CheckoutRefusalFilter, NoStorefrontFilter, TooManyCheckoutAttemptsFilter)
export class CheckoutController {
  constructor(private readonly commands: CommandGateway) {}

  @Post(':subdomain/checkout')
  @UseInterceptors(CheckoutAttemptsInterceptor)
  @HttpCode(HttpStatus.OK)
  async start(
    @Param('subdomain') subdomain: string,
    @Body(shapeOf(CheckoutRequest)) { marketId, basket, acceptedTermsOfSale, customerName }: z.infer<typeof CheckoutRequest>,
  ): Promise<{ url: string }> {
    return { url: await this.commands.execute(new StartCheckout(subdomain, marketId, basket.map(({ variant, ...line }) => ({ ...line, variantId: variant })), acceptedTermsOfSale, customerName)) };
  }
}
