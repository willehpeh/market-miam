import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts } from '@market-miam/ordering';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { assignSubdomainFor, publishStorefrontFor } from '../testing/api-test-app';
import { StripeEvents } from '../testing/stripe-events';
import { legalIdentity } from '../testing/legal-identity';
import { VendorApi } from '../testing/vendor-api';

const registration = { registrationId: 'registration-1', accountToken: 'accttok_test_1' };

export async function openForOrders(
  app: INestApplication,
  vendor: VendorApi,
  paymentAccounts: InMemoryPaymentAccounts,
  { cardPayments = 'active' } = {},
): Promise<string> {
  await vendor.register().expect(201);
  await vendor.provideLegalIdentity(legalIdentity('franchise')).expect(200);
  await publishStorefrontFor(app, 'acme-bakery');
  await assignSubdomainFor(app, 'acme-bakery', 'acme');
  await app.get(Subscriptions).drain();
  await vendor.startPaymentAccountRegistration(registration).expect(202);
  await app.get(Subscriptions).drain();
  const accountId = InMemoryPaymentAccounts.accountIdFor(registration.registrationId);
  if (cardPayments === 'active') {
    paymentAccounts.completeOnboarding(accountId);
  }
  await new StripeEvents(app).accountUpdated('evt_test_1', accountId).expect(200);
  await app.get(Subscriptions).drain();
  return accountId;
}
