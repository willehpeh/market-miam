import { afterEach, describe, expect, it } from 'vitest';
import { Global, INestApplication, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { DataEncryptionKeyStoreUnreachableError, Outages, QueryGateway } from '@market-miam/event-sourcing';
import { PaymentAccountsUnreachableError, PaymentsUnreachableError } from '@market-miam/ordering';
import { Auth0AccountsModule } from './ops/accounts/auth0-accounts.module';
import { Auth0UnreachableError } from './ops/accounts/auth0-unreachable.error';
import { KeyRefusedByAuth0Error } from './ops/accounts/key-refused-by-auth0.error';
import { RequestRefusedByAuth0Error } from './ops/accounts/request-refused-by-auth0.error';
import { BrevoModule } from './ordering/brevo/brevo.module';
import { BrevoUnreachableError } from './ordering/brevo/brevo-unreachable.error';
import { KeyRefusedByBrevoError } from './ordering/brevo/key-refused-by-brevo.error';
import { OutOfCreditsAtBrevoError } from './ordering/brevo/out-of-credits-at-brevo.error';
import { KeyRefusedByStripeError } from './ordering/stripe/key-refused-by-stripe.error';
import { StripeModule } from './ordering/stripe/stripe.module';
import { bootApiTestApp } from './testing/api-test-app';
import { OutagesStandIn } from './testing/outages-stand-in';

@Global()
@Module({ providers: [{ provide: QueryGateway, useValue: {} }], exports: [QueryGateway] })
class QueriesStandIn {}

const configuration = {
  AUTH0_ISSUER: 'https://auth0.test/',
  AUTH0_MGMT_CLIENT_ID: 'management-client',
  AUTH0_MGMT_CLIENT_SECRET: 'management-secret',
  STRIPE_API_URL: 'https://stripe.test/',
  STRIPE_SECRET_KEY: 'sk_test_fake',
  BREVO_API_URL: 'https://brevo.test/',
  BREVO_API_KEY: 'xkeysib-fake',
  CUSTOMER_EMAILS_SENDER: 'commandes@marketmiam.test',
  OPERATOR_ALARMS_EMAIL: 'operator@marketmiam.test',
};

describe('The outages a processor waits out', () => {
  let app: INestApplication;

  afterEach(async () => {
    await app.close();
  });

  const thirdPartyModules = async (): Promise<INestApplication> => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, skipProcessEnv: true, load: [() => configuration] }),
        OutagesStandIn,
        QueriesStandIn,
        StripeModule,
        BrevoModule,
        Auth0AccountsModule,
      ],
    }).compile();
    return moduleRef.createNestApplication().init();
  };

  it.each([
    new PaymentsUnreachableError(),
    new PaymentAccountsUnreachableError(),
    new KeyRefusedByStripeError(401),
    new BrevoUnreachableError(),
    new KeyRefusedByBrevoError(403),
    new OutOfCreditsAtBrevoError(),
    new Auth0UnreachableError(),
    new KeyRefusedByAuth0Error('create a user', 403, 'insufficient_scope'),
  ])('include $name, which stops every vendor', async (failure) => {
    app = await thirdPartyModules();

    expect(app.get(Outages).include(failure)).toBe(true);
  });

  it('leave out a refusal by Auth0 of one request, which is tried seven times', async () => {
    app = await thirdPartyModules();

    expect(app.get(Outages).include(new RequestRefusedByAuth0Error('create a user', 400, 'inexistent_connection'))).toBe(false);
  });

  it('include the key store being unreachable', async () => {
    app = await bootApiTestApp();

    expect(app.get(Outages).include(new DataEncryptionKeyStoreUnreachableError())).toBe(true);
  });
});
