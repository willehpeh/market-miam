import { NEVER } from 'rxjs';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModuleBuilder } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { Clock, Email, Instant, StubClock } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';
import { EventStore } from '@market-miam/event-sourcing';
import {
  StorefrontOpened,
  StorefrontPublished,
  marketDaysPersonalDataFields,
} from '@market-miam/market-days';
import {
  InMemorySubdomainRegistry,
  InMemoryVendorAccounts,
  vendorPersonalDataFields,
  vendorKeyScopes,
  VendorAccounts,
} from '@market-miam/vendors';
import { CustomerEmails, InMemoryCustomerEmails, InMemoryOperatorEmails, InMemoryVendorEmails, OperatorEmails, VendorEmails, InMemoryPaymentAccounts, InMemoryPayments, PaymentAccounts, Payments } from '@market-miam/ordering';
import { StaticTokenVerifier, type VerifiedVendor } from '@market-miam/auth';
import { AuthModule, OperatorAuthModule } from '@market-miam/auth-nestjs';
import { MarketDaysModule } from '../market-days/market-days.module';
import { VendorsModule } from '../vendors/vendors.module';
import { OpsModule } from '../ops/ops.module';
import { OrderingModule } from '../ordering/ordering.module';
import { PublicStorefrontModule } from '../public-storefront/public-storefront.module';
import { QueriedStorefronts } from '../public-storefront/queried-storefronts';
import { Storefronts } from '../public-storefront/storefronts';
import { orderPersonalData } from '../ordering/order-personal-data';
import { CUSTOMER_DETAILS_SWEEP_TICKS } from '../ordering/customer-details-sweep';
import { UNANSWERED_ORDERS_SWEEP_TICKS } from '../ordering/unanswered-orders-sweep';
import { UNCOLLECTED_ORDERS_SWEEP_TICKS } from '../ordering/uncollected-orders-sweep';
import { FakeOperatorTokenVerifier } from './fake-operator-token-verifier';
import { Account, Accounts } from '../ops/accounts/accounts';
import { FakeAccounts } from './fake-accounts';
import { DevelopmentAccountsModule } from '../ops/accounts/development-accounts.module';
import { DevelopmentStripeModule } from '../ordering/stripe/development-stripe.module';
import { DevelopmentBrevoModule } from '../ordering/brevo/development-brevo.module';
import { EventSourcingModule } from '../event-sourcing/event-sourcing.module';
import { HealthModule } from '../health/health.module';
import { InMemoryPersistenceModule } from '../persistence/in-memory-persistence.module';
import { globalFilters } from '../global-filters';
import { applicationOptions } from '../application-options';
import { PollSchedule } from '../event-sourcing/poll-schedule';
import { FakeSignedUploads, SignedUploads } from '../signed-uploads';
import { EventDestinations } from '../ordering/stripe/event-destinations';
import { FakeEventDestinations } from '../ordering/stripe/fake-event-destinations';
import { PAYMENTS_EVENT_DESTINATION, STRIPE_ACCOUNTS_SIGNING_SECRET, STRIPE_PAYMENTS_SIGNING_SECRET } from './stripe-events';

export const testVendor: VerifiedVendor = {
  vendorId: new VendorId('acme-bakery'),
  email: new Email('owner@acme.test'),
};

export const FAKE_PUBLISHABLE_KEY = 'pk_test_fake';

export const FIXED_NOW = '2026-06-23T09:00:00.000Z';

export const fixedClock: Clock = new StubClock(() => new Instant(FIXED_NOW));

export interface ApiTestOptions {
  vendor?: VerifiedVendor;
  clock?: Clock;
  signer?: SignedUploads;
  // 'disabled' (default): tests drive projections explicitly via drain().
  // 'live': keep the profile's real poke-driven polling — for tests of that wiring.
  polling?: 'live' | 'disabled';
  // The identity provider's accounts, as the operator API lists them.
  accounts?: Account[];
  // Vendors' sign-in accounts, as the invitation processor opens them.
  vendorAccounts?: InMemoryVendorAccounts;
  paymentAccounts?: PaymentAccounts;
  eventDestinations?: FakeEventDestinations;
  payments?: Payments;
  customerEmails?: CustomerEmails;
  vendorEmails?: VendorEmails;
  operatorEmails?: OperatorEmails;
  cachesStorefronts?: boolean;
}

export function apiTestModule(options: ApiTestOptions = {}): TestingModuleBuilder {
  const {
    vendor = testVendor,
    clock,
    signer = new FakeSignedUploads(),
    polling = 'disabled',
    accounts = [],
    vendorAccounts = new InMemoryVendorAccounts(),
    paymentAccounts = new InMemoryPaymentAccounts(),
    payments = new InMemoryPayments(),
    eventDestinations = new FakeEventDestinations(),
    customerEmails = new InMemoryCustomerEmails(),
    vendorEmails = new InMemoryVendorEmails(),
    operatorEmails = new InMemoryOperatorEmails(),
    cachesStorefronts = false,
  } = options;
  const builder = Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        skipProcessEnv: true,
        load: [
          () => ({
            STRIPE_ACCOUNTS_WEBHOOK_SECRET: STRIPE_ACCOUNTS_SIGNING_SECRET,
            STRIPE_PAYMENTS_WEBHOOK_SECRET: STRIPE_PAYMENTS_SIGNING_SECRET,
            STRIPE_PAYMENTS_EVENT_DESTINATION: PAYMENTS_EVENT_DESTINATION,
            STOREFRONT_ADDRESS_PATTERN: 'https://{subdomain}.marketmiam.test',
            STRIPE_PUBLISHABLE_KEY: FAKE_PUBLISHABLE_KEY,
            VENDOR_APP_URL: 'https://vendor.marketmiam.test',
          }),
        ],
      }),
      AuthModule.forRootAsync({ useFactory: () => new StaticTokenVerifier(vendor) }),
      OperatorAuthModule.forRootAsync({ useFactory: () => new FakeOperatorTokenVerifier() }),
      InMemoryPersistenceModule,
      DevelopmentAccountsModule,
      DevelopmentStripeModule,
      DevelopmentBrevoModule,
      EventSourcingModule.forRoot({ ...vendorPersonalDataFields, ...marketDaysPersonalDataFields }, vendorKeyScopes, [orderPersonalData]),
      HealthModule,
      MarketDaysModule,
      VendorsModule,
      OrderingModule,
      PublicStorefrontModule,
      OpsModule,
    ],
    providers: [...globalFilters],
  });
  if (polling === 'disabled') {
    builder.overrideProvider(PollSchedule).useValue(PollSchedule.never());
  }
  builder.overrideProvider(CUSTOMER_DETAILS_SWEEP_TICKS).useValue(NEVER);
  builder.overrideProvider(UNANSWERED_ORDERS_SWEEP_TICKS).useValue(NEVER);
  builder.overrideProvider(UNCOLLECTED_ORDERS_SWEEP_TICKS).useValue(NEVER);
  builder.overrideProvider(SignedUploads).useValue(signer);
  builder.overrideProvider(Accounts).useValue(new FakeAccounts(accounts));
  builder.overrideProvider(VendorAccounts).useValue(vendorAccounts);
  builder.overrideProvider(PaymentAccounts).useValue(paymentAccounts);
  builder.overrideProvider(Payments).useValue(payments);
  builder.overrideProvider(EventDestinations).useValue(eventDestinations);
  builder.overrideProvider(CustomerEmails).useValue(customerEmails);
  builder.overrideProvider(VendorEmails).useValue(vendorEmails);
  builder.overrideProvider(OperatorEmails).useValue(operatorEmails);
  if (clock) {
    builder.overrideProvider(Clock).useValue(clock);
  }
  if (!cachesStorefronts) {
    builder.overrideProvider(Storefronts).useFactory({ factory: (queried: QueriedStorefronts) => queried, inject: [QueriedStorefronts] });
  }
  return builder;
}

export async function startApp(builder: TestingModuleBuilder): Promise<INestApplication> {
  const app = (await builder.compile()).createNestApplication(applicationOptions);
  await app.init();
  return app;
}

export function bootApiTestApp(options: ApiTestOptions = {}): Promise<INestApplication> {
  return startApp(apiTestModule(options));
}

export async function openStorefrontFor(app: INestApplication, vendorId: string): Promise<void> {
  const opened: StorefrontOpened = { type: 'StorefrontOpened', payload: { vendorId }, version: 1 };
  const store = app.get(EventStore);
  await store.append(`storefront-${vendorId}`, [opened], 0, { vendorId });
}

export async function assignSubdomainFor(app: INestApplication, vendorId: string, subdomain: string): Promise<void> {
  await app.get(InMemorySubdomainRegistry).register(subdomain, vendorId);
}

export async function publishStorefrontFor(app: INestApplication, vendorId: string): Promise<void> {
  await openStorefrontFor(app, vendorId);
  const published: StorefrontPublished = { type: 'StorefrontPublished', payload: {}, version: 1 };
  await app.get(EventStore).append(`storefront-${vendorId}`, [published], 1, { vendorId });
}
