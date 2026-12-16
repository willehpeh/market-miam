import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Clock } from '@market-miam/common';
import { OperatorTokenVerifier, TokenVerifier } from '@market-miam/auth';
import { Migrations } from '../database/migrations';
import { applicationOptions } from '../application-options';
import { FakeSignedUploads, SignedUploads } from '../signed-uploads';
import { FakeOperatorTokenVerifier } from './fake-operator-token-verifier';
import { FakeTokenVerifier } from './fake-token-verifier';
import { SweepsByHand } from './sweeps-by-hand';
import { FAKE_STRIPE_KEY } from './fake-stripe';
import { PAYMENTS_EVENT_DESTINATION, STRIPE_ACCOUNTS_SIGNING_SECRET, STRIPE_PAYMENTS_SIGNING_SECRET } from './stripe-events';

// The api as production assembles it, AppModule whole, on Postgres. Faked at its edges only:
// who signs in, vendor or operator; Auth0's Management API, as the server at `auth0Issuer`;
// Cloudinary, which the api only signs for; Stripe, as the server at `stripeUrl`; time, as
// `clock`, and the sweeps' timers, as `sweeps`. Configuration arrives as production's does, through
// the environment.
export type ProductionEdges = { connectionString: string; auth0Issuer: string; stripeUrl: string; clock: Clock; sweeps: SweepsByHand };

export async function bootProductionApp({ connectionString, auth0Issuer, stripeUrl, clock, sweeps }: ProductionEdges): Promise<INestApplication> {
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
    // startPostgres() has applied database/migrations already.
    .overrideProvider(Migrations)
    .useValue({})
    .compile();
  const app = moduleRef.createNestApplication({ ...applicationOptions, logger: false });
  await app.listen(0);
  return app;
}
