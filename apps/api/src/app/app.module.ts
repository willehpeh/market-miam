import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthModule, OperatorAuthModule } from '@market-miam/auth-nestjs';
import { marketDaysPersonalDataFields } from '@market-miam/market-days';
import { vendorPersonalDataFields, vendorKeyScopes } from '@market-miam/vendors';
import { MarketDaysModule } from './market-days/market-days.module';
import { VendorsModule } from './vendors/vendors.module';
import { OpsModule } from './ops/ops.module';
import { OrderingModule } from './ordering/ordering.module';
import { PublicStorefrontModule } from './public-storefront/public-storefront.module';
import { orderPersonalData } from './ordering/order-personal-data';
import { StripeModule } from './ordering/stripe/stripe.module';
import { DevelopmentStripeModule } from './ordering/stripe/development-stripe.module';
import { BrevoModule } from './ordering/brevo/brevo.module';
import { DevelopmentBrevoModule } from './ordering/brevo/development-brevo.module';
import { EventSourcingModule } from './event-sourcing/event-sourcing.module';
import { InMemoryPersistenceModule } from './persistence/in-memory-persistence.module';
import { PostgresPersistenceModule } from './persistence/postgres-persistence.module';
import { DevelopmentAccountsModule } from './ops/accounts/development-accounts.module';
import { Auth0AccountsModule } from './ops/accounts/auth0-accounts.module';
import { globalFilters } from './global-filters';
import { tokenVerifierFor } from './token-verifier.factory';
import { operatorTokenVerifierFor } from './operator-token-verifier.factory';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['apps/api/.env', '.env'],
    }),
    AuthModule.forRootAsync({
      inject: [ConfigService],
      useFactory: tokenVerifierFor,
    }),
    OperatorAuthModule.forRootAsync({
      inject: [ConfigService],
      useFactory: operatorTokenVerifierFor,
    }),
    HealthModule,
    process.env.NODE_ENV === 'development'
      // Development runs entirely in memory so local dev needs no running postgres.
      // Only the exact value `development` opts out of postgres;
      // every other environment (and the production build) uses it.
      ? InMemoryPersistenceModule
      : PostgresPersistenceModule,
    // Likewise for the identity provider: Auth0 everywhere but `development`.
    process.env.NODE_ENV === 'development' ? DevelopmentAccountsModule : Auth0AccountsModule,
    process.env.NODE_ENV === 'development' ? DevelopmentStripeModule : StripeModule,
    process.env.NODE_ENV === 'development' ? DevelopmentBrevoModule : BrevoModule,
    EventSourcingModule.forRoot({ ...vendorPersonalDataFields, ...marketDaysPersonalDataFields }, vendorKeyScopes, [orderPersonalData]),
    MarketDaysModule,
    VendorsModule,
    OrderingModule,
    PublicStorefrontModule,
    OpsModule,
  ],
  providers: [...globalFilters],
})
export class AppModule {}
