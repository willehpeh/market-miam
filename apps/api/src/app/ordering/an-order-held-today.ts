import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { publishStorefrontFor } from '../testing/api-test-app';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { planTuesday, TUESDAY } from './tuesday-at-belleville';

const registration = { registrationId: 'registration-1', accountToken: 'accttok_test_1' };

export const lines = [
  { dishId: 'item-1', name: 'Bœuf bourguignon', quantity: 2, unitPrice: 1300 },
  { dishId: 'item-2', name: 'Pizza', variant: 'Pepperoni', quantity: 1, unitPrice: 1200 },
];

export async function holdAnOrderToday(app: INestApplication, vendor: VendorApi, payments: InMemoryPayments): Promise<string> {
  const accountId = await connectPaymentAccount(app, vendor);
  await planTuesday(app, vendor);
  payments.complete('cs_test_1', {
    vendorId: 'acme-bakery',
    order: { orderId: 'order-1', marketId: 'market-1', date: TUESDAY, lines, paymentId: 'pi_test_1' },
  });
  return accountId;
}

export async function connectPaymentAccount(app: INestApplication, vendor: VendorApi): Promise<string> {
  await publishStorefrontFor(app, 'acme-bakery');
  await app.get(Subscriptions).drain();
  await vendor.startPaymentAccountRegistration(registration).expect(202);
  await app.get(Subscriptions).drain();
  const accountId = InMemoryPaymentAccounts.accountIdFor(registration.registrationId);
  await new StripeEvents(app).accountUpdated('evt_test_1', accountId).expect(200);
  await app.get(Subscriptions).drain();
  return accountId;
}
