import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts } from '@market-miam/ordering';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { assignSubdomainFor, publishStorefrontFor } from '../testing/api-test-app';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';

const registration = { registrationId: 'registration-1', accountToken: 'accttok_test_1' };

export const legalIdentity = (vatRegime: 'franchise' | 'assujetti') => ({
  siret: '73282932000074',
  legalName: 'Chez Marie SARL',
  street: '12 rue des Halles',
  codePostal: '92330',
  town: 'Sceaux',
  contactEmail: 'contact@chez-marie.fr',
  phone: '06 12 34 56 78',
  vatRegime,
  mediatorName: 'CM2C',
  mediatorUrl: 'https://www.cm2c.net',
  legalForm: 'SARL',
  shareCapital: '5000',
  registryCity: 'Nanterre',
  legalRepresentative: 'Marie Dupont',
});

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
