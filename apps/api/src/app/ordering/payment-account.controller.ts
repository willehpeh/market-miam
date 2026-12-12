import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { CurrentVendor, JwtAuthGuard } from '@market-miam/auth-nestjs';
import type { VerifiedVendor } from '@market-miam/auth';
import { Clock } from '@market-miam/common';
import { CommandGateway, QueryGateway } from '@market-miam/event-sourcing';
import { ContinueOnboarding, FindPaymentAccount, MerchantView, OpenPaymentDashboard, StartPaymentAccountRegistration } from '@market-miam/ordering';
import { shapeOf } from '../shape-of.pipe';
import { PublishableKey } from './stripe/publishable-key';

const RegistrationBody = z.object({ registrationId: z.string(), accountToken: z.string() });

@Controller('payment-account')
export class PaymentAccountController {
  constructor(
    private readonly commands: CommandGateway,
    private readonly queries: QueryGateway,
    private readonly clock: Clock,
    private readonly publishableKey: PublishableKey,
  ) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  async find(@CurrentVendor() vendor: VerifiedVendor): Promise<MerchantView & { publishableKey: string }> {
    const view: MerchantView = await this.queries.execute(new FindPaymentAccount(vendor.vendorId.value()));
    return { ...view, publishableKey: this.publishableKey.value() };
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

  @Post('onboarding-link')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async onboardingLink(@CurrentVendor() vendor: VerifiedVendor): Promise<{ url: string }> {
    return { url: await this.commands.execute(new ContinueOnboarding(vendor.vendorId.value())) };
  }

  @Post('dashboard-link')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async dashboardLink(@CurrentVendor() vendor: VerifiedVendor): Promise<{ url: string }> {
    return { url: await this.commands.execute(new OpenPaymentDashboard(vendor.vendorId.value())) };
  }
}
