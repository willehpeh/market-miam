import { randomBytes } from 'node:crypto';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';
import { EventStore, PostgresUnitOfWork, UnitOfWork } from '@market-miam/event-sourcing';
import {
  CatalogueViews,
  MarketScheduleViews,
  PostgresCatalogueViews,
  PostgresMarketScheduleViews,
  PostgresSubdomainRegistry,
  PostgresVendorStorefrontViews,
  SubdomainRegistry,
  vendorPersonalDataFields,
  vendorKeyScopes,
  VendorStorefrontViews,
} from '@market-miam/market-days';
import { StaticTokenVerifier } from '@market-miam/auth';
import { AuthModule } from '@market-miam/auth-nestjs';
import { ApplicationEventStore } from '@market-miam/event-sourcing';
import { EventSourcingModule } from '../event-sourcing/event-sourcing.module';
import { MarketDaysModule } from '../market-days/market-days.module';
import { testVendor } from '../testing/api-test-app';
import { PostgresPersistenceModule } from './postgres-persistence.module';
import { Auth0AccountsModule } from '../ops/accounts/auth0-accounts.module';
import {
  MarketDayKeyStore,
  MerchantViews,
  OrderListViews,
  PaymentAccounts,
  Payments,
  PostgresMarketDayKeyStore,
  PostgresMerchantViews,
  PostgresOrderListViews,
} from '@market-miam/ordering';
import { StripePaymentAccounts } from '../ordering/stripe/stripe-payment-accounts';
import { StripePayments } from '../ordering/stripe/stripe-payments';

// Resolves the postgres profile's graph without a database: nothing here calls a
// port, and the things that would connect (the Pool, migrations, LISTEN) are lazy
// or start on lifecycle hooks that compile() never fires.
//
// This guards the arm of AppModule's persistence branch every other api spec skips
// — they all run on memory. A missing provider or a bad inject list on this side is
// invisible to the type checker, so without this it would surface as a failed
// production boot.
describe('PostgresPersistenceModule', () => {
  const compile = () =>
    Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          skipProcessEnv: true,
          load: [
            () => ({
              DATABASE_CONNECTION_STRING: 'postgres://user:password@localhost:5432/nowhere',
              MASTER_KEY: randomBytes(32).toString('base64'),
              CLOUDINARY_CLOUD_NAME: 'nowhere',
              CLOUDINARY_API_KEY: 'key',
              CLOUDINARY_API_SECRET: 'secret',
              AUTH0_ISSUER: 'https://tenant.example.com/',
              AUTH0_MGMT_CLIENT_ID: 'management-client',
              AUTH0_MGMT_CLIENT_SECRET: 'management-secret',
              STRIPE_API_URL: 'https://api.stripe.test/',
              STRIPE_SECRET_KEY: 'sk_test_fake',
            }),
          ],
        }),
        AuthModule.forRootAsync({ useFactory: () => new StaticTokenVerifier(testVendor) }),
        PostgresPersistenceModule,
        Auth0AccountsModule,
        EventSourcingModule.forRoot(vendorPersonalDataFields, vendorKeyScopes),
        MarketDaysModule,
      ],
    }).compile();

  it('answers every port with a postgres adapter', async () => {
    const app = await compile();

    expect([
      app.get(EventStore),
      app.get(UnitOfWork),
      app.get(VendorStorefrontViews),
      app.get(CatalogueViews),
      app.get(MarketScheduleViews),
      app.get(SubdomainRegistry),
      app.get(MerchantViews),
      app.get(OrderListViews),
      app.get(MarketDayKeyStore),
      app.get(PaymentAccounts),
      app.get(Payments),
    ]).toEqual([
      expect.any(ApplicationEventStore),
      expect.any(PostgresUnitOfWork),
      expect.any(PostgresVendorStorefrontViews),
      expect.any(PostgresCatalogueViews),
      expect.any(PostgresMarketScheduleViews),
      expect.any(PostgresSubdomainRegistry),
      expect.any(PostgresMerchantViews),
      expect.any(PostgresOrderListViews),
      expect.any(PostgresMarketDayKeyStore),
      expect.any(StripePaymentAccounts),
      expect.any(StripePayments),
    ]);
  });
});
