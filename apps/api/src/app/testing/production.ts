import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Clock } from '@market-miam/common';
import { OperatorTokenVerifier, TokenVerifier } from '@market-miam/auth';
import { Migrations } from '../database/migrations';
import { applicationOptions } from '../application-options';
import { FakeSignedUploads, SignedUploads } from '../signed-uploads';
import { QueriedStorefronts } from '../public-storefront/queried-storefronts';
import { Storefronts } from '../public-storefront/storefronts';
import { FakeOperatorTokenVerifier } from './fake-operator-token-verifier';
import { FakeTokenVerifier } from './fake-token-verifier';
import { SweepsByHand } from './sweeps-by-hand';
import { PostgresHarness, startPostgres } from '@market-miam/testing';
import { FakeAuth0 } from './fake-auth0';
import { FAKE_BREVO_KEY, FakeBrevo } from './fake-brevo';
import { FAKE_STRIPE_KEY, FakeStripe } from './fake-stripe';
import { StripeDelivery } from './stripe-delivery';
import { PAYMENTS_EVENT_DESTINATION, STRIPE_ACCOUNTS_SIGNING_SECRET, STRIPE_PAYMENTS_SIGNING_SECRET } from './stripe-events';

export type FakedTime = { clock: Clock; sweeps: SweepsByHand };

// The api as production assembles it, AppModule whole, on Postgres. Faked at its edges only:
// who signs in, vendor or operator; Auth0's Management API, as `auth0`; Cloudinary, which the
// api only signs for; Stripe, as `stripe`; Brevo, as `brevo`; time, as the clock, and the sweeps' timers. Configuration
// arrives as production's does, through the environment. Its storefronts are not cached: the clock stands still
// between a scenario's steps, and a read retried until it agrees would never see past the cache.
export class Production {
  private constructor(
    readonly app: INestApplication,
    readonly postgres: PostgresHarness,
    readonly auth0: FakeAuth0,
    readonly stripe: FakeStripe,
    readonly stripeUrl: string,
    readonly brevo: FakeBrevo,
  ) {}

  static async boot(time: FakedTime): Promise<Production> {
    const postgres = await startPostgres();
    const auth0 = new FakeAuth0();
    const stripe = new FakeStripe();
    const stripeUrl = await stripe.start();
    stripe.addEventDestination(PAYMENTS_EVENT_DESTINATION);
    const brevo = new FakeBrevo();
    const app = await assemble(postgres.connectionString, await auth0.start(), stripeUrl, await brevo.start(), time);
    stripe.notifies(new StripeDelivery(`${await app.getUrl()}/`, time.clock));
    return new Production(app, postgres, auth0, stripe, stripeUrl, brevo);
  }

  async stop(): Promise<void> {
    await this.app.close();
    await this.auth0.stop();
    await this.stripe.stop();
    await this.brevo.stop();
    await this.postgres.stop();
  }
}

async function assemble(connectionString: string, auth0Issuer: string, stripeUrl: string, brevoUrl: string, { clock, sweeps }: FakedTime): Promise<INestApplication> {
  Object.assign(process.env, {
    DATABASE_CONNECTION_STRING: connectionString,
    // Fixed, not random, as in bootPostgresApp: a re-run must unwrap the keys it left.
    MASTER_KEY: Buffer.alloc(32).toString('base64'),
    AUTH0_ISSUER: auth0Issuer,
    AUTH0_AUDIENCE: 'https://api.marketmiam.test',
    AUTH0_OPS_AUDIENCE: 'https://api.marketmiam.test/ops',
    AUTH0_MGMT_CLIENT_ID: 'management-client',
    AUTH0_MGMT_CLIENT_SECRET: 'management-secret',
    STRIPE_API_URL: stripeUrl,
    STRIPE_SECRET_KEY: FAKE_STRIPE_KEY,
    STRIPE_PUBLISHABLE_KEY: 'pk_test_fake',
    STRIPE_ACCOUNTS_WEBHOOK_SECRET: STRIPE_ACCOUNTS_SIGNING_SECRET,
    STRIPE_PAYMENTS_WEBHOOK_SECRET: STRIPE_PAYMENTS_SIGNING_SECRET,
    STRIPE_PAYMENTS_EVENT_DESTINATION: PAYMENTS_EVENT_DESTINATION,
    BREVO_API_URL: brevoUrl,
    BREVO_API_KEY: FAKE_BREVO_KEY,
    CUSTOMER_EMAILS_SENDER: 'commandes@marketmiam.test',
    OPERATOR_ALARMS_EMAIL: 'operator@marketmiam.test',
    STOREFRONT_ADDRESS_PATTERN: 'https://{subdomain}.marketmiam.test',
    VENDOR_APP_URL: 'https://vendor.marketmiam.test',
  });
  // Imported once the environment is set: the module reads it as it loads.
  const { AppModule } = await import('../app.module');
  const moduleRef = await sweeps
    .driveIn(Test.createTestingModule({ imports: [AppModule] }))
    .overrideProvider(TokenVerifier)
    .useValue(new FakeTokenVerifier())
    .overrideProvider(OperatorTokenVerifier)
    .useValue(new FakeOperatorTokenVerifier())
    .overrideProvider(SignedUploads)
    .useValue(new FakeSignedUploads())
    .overrideProvider(Clock)
    .useValue(clock)
    .overrideProvider(Storefronts)
    .useFactory({ factory: (queried: QueriedStorefronts) => queried, inject: [QueriedStorefronts] })
    // startPostgres() has applied database/migrations already.
    .overrideProvider(Migrations)
    .useValue({})
    .compile();
  const app = moduleRef.createNestApplication({ ...applicationOptions, logger: false });
  await app.listen(0);
  return app;
}
