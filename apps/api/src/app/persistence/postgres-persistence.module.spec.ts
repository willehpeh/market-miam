import { randomBytes } from 'node:crypto';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { Pool } from 'pg';
import { describe, expect, it } from 'vitest';
import {
  Checkpoints,
  DatabaseUnreachableError,
  EventStore,
  FailedEvents,
  Outages,
  PostgresCheckpoints,
  PostgresFailedEvents,
  PostgresUnitOfWork,
  UnitOfWork,
} from '@market-miam/event-sourcing';
import {
  CatalogueViews,
  MarketScheduleViews,
  PostgresCatalogueViews,
  PostgresMarketScheduleViews,
  PostgresVendorStorefrontViews,
  VendorStorefrontViews,
} from '@market-miam/market-days';
import {
  PostgresSubdomainRegistry,
  SubdomainRegistry,
  vendorPersonalDataFields,
  vendorKeyScopes,
} from '@market-miam/vendors';
import { StaticTokenVerifier } from '@market-miam/auth';
import { AuthModule } from '@market-miam/auth-nestjs';
import { ApplicationEventStore } from '@market-miam/event-sourcing';
import { EventSourcingModule } from '../event-sourcing/event-sourcing.module';
import { MarketDaysModule } from '../market-days/market-days.module';
import { VendorsModule } from '../vendors/vendors.module';
import { testVendor } from '../testing/api-test-app';
import { FakeLogger } from '../testing/fake-logger';
import { PostgresPersistenceModule } from './postgres-persistence.module';
import { Auth0AccountsModule } from '../ops/accounts/auth0-accounts.module';
import {
  MarketDayKeyStore,
  MerchantViews,
  OrderListViews,
  PostgresMarketDayKeyStore,
  PostgresMerchantViews,
  PostgresOrderListViews,
} from '@market-miam/ordering';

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
            }),
          ],
        }),
        AuthModule.forRootAsync({ useFactory: () => new StaticTokenVerifier(testVendor) }),
        PostgresPersistenceModule,
        Auth0AccountsModule,
        EventSourcingModule.forRoot(vendorPersonalDataFields, vendorKeyScopes),
        MarketDaysModule,
        VendorsModule,
      ],
    }).compile();

  it('counts a database with no connection to give as an outage, which a processor waits out without spending its tries', async () => {
    const app = await compile();

    expect(app.get(Outages).include(new DatabaseUnreachableError(new Error('timeout exceeded when trying to connect')))).toBe(true);
  });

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
      app.get(Checkpoints),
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
      expect.any(PostgresCheckpoints),
    ]);
  });

  it('keeps the events set aside in Postgres, where a restart loses none', async () => {
    const app = await compile();

    expect(app.get(FailedEvents)).toBeInstanceOf(PostgresFailedEvents);
  });

  it('logs the loss of an unused connection, leaving the process running', async () => {
    const app = await compile();
    const logger = new FakeLogger();
    app.useLogger(logger);

    expect(() => app.get(Pool).emit('error', new Error('terminating connection'))).not.toThrow();

    expect(logger.errors()).toHaveLength(1);
  });
});
