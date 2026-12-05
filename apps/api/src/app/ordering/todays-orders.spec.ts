import { afterEach, beforeEach, describe, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { bootApiTestApp, FIXED_NOW, fixedClock, publishStorefrontFor, testVendor } from '../testing/api-test-app';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { planTuesday, TUESDAY } from './tuesday-at-belleville';

const registration = { registrationId: 'registration-1', accountToken: 'accttok_test_1' };

const lines = [
  { dishId: 'item-1', name: 'Bœuf bourguignon', quantity: 2, unitPrice: 1300 },
  { dishId: 'item-2', name: 'Pizza', variant: 'Pepperoni', quantity: 1, unitPrice: 1200 },
];

describe('Today’s orders over HTTP', () => {
  let app: INestApplication;
  let vendor: VendorApi;
  let payments: InMemoryPayments;

  beforeEach(async () => {
    payments = new InMemoryPayments();
    app = await bootApiTestApp({ clock: fixedClock, payments });
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
  });

  afterEach(async () => {
    await app.close();
  });

  it('lists the orders the vendor received today at a market', async () => {
    const accountId = await confirmPaymentAccount();
    await planTuesday(app, vendor);
    payments.complete('cs_test_1', {
      vendorId: 'acme-bakery',
      order: { orderId: 'order-1', marketId: 'market-1', date: TUESDAY, lines, paymentId: 'pi_test_1' },
    });
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
    await app.get(Subscriptions).drain();

    await vendor
      .todaysOrders('market-1')
      .expect(200, [{ number: 1, lines, receivedAt: FIXED_NOW, status: 'awaiting-answer' }]);
  });

  async function confirmPaymentAccount(): Promise<string> {
    await publishStorefrontFor(app, 'acme-bakery');
    await app.get(Subscriptions).drain();
    await vendor.startPaymentAccountRegistration(registration).expect(202);
    await app.get(Subscriptions).drain();
    const accountId = InMemoryPaymentAccounts.accountIdFor(registration.registrationId);
    await new StripeEvents(app).accountUpdated('evt_test_1', accountId).expect(200);
    await app.get(Subscriptions).drain();
    return accountId;
  }
});
