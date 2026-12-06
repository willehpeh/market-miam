import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { CurrentVendor, JwtAuthGuard } from '@market-miam/auth-nestjs';
import type { VerifiedVendor } from '@market-miam/auth';
import { Clock } from '@market-miam/common';
import { CommandGateway, QueryGateway } from '@market-miam/event-sourcing';
import { FindPaymentAccount, MerchantView, StartPaymentAccountRegistration } from '@market-miam/ordering';
import { shapeOf } from '../shape-of.pipe';

const RegistrationBody = z.object({ registrationId: z.string(), accountToken: z.string() });

@Controller('payment-account')
export class PaymentAccountController {
  constructor(
    private readonly commands: CommandGateway,
    private readonly queries: QueryGateway,
    private readonly clock: Clock,
  ) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  find(@CurrentVendor() vendor: VerifiedVendor): Promise<MerchantView> {
    return this.queries.execute(new FindPaymentAccount(vendor.vendorId.value()));
  }

  @Post('registrations')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(JwtAuthGuard)
  async startRegistration(
    @CurrentVendor() vendor: VerifiedVendor,
    @Body(shapeOf(RegistrationBody)) { registrationId, accountToken }: z.infer<typeof RegistrationBody>,
  ): Promise<void> {
    await this.commands.execute(
      new StartPaymentAccountRegistration(vendor.vendorId.value(), registrationId, accountToken, this.clock.now().value()),
    );
  }
}
