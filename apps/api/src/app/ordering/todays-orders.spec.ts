import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { bootApiTestApp, fixedClock, testVendor } from '../testing/api-test-app';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { holdAnOrderToday } from './an-order-held-today';

describe('Today’s orders over HTTP', () => {
  let app: INestApplication;
  let vendor: VendorApi;
  let payments: InMemoryPayments;
  let paymentAccounts: InMemoryPaymentAccounts;

  beforeEach(async () => {
    payments = new InMemoryPayments();
    paymentAccounts = new InMemoryPaymentAccounts();
    app = await bootApiTestApp({ clock: fixedClock, payments, paymentAccounts });
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
  });

  afterEach(async () => {
    await app.close();
  });

  it('lists the orders the vendor received today at a market', async () => {
    const accountId = await holdAnOrderToday(app, vendor, { payments, paymentAccounts });
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
    await app.get(Subscriptions).drain();

    await vendor
      .todaysOrders('market-1')
      .expect(200, [
        {
          orderId: 'order-1',
          number: 1,
          lines: [
            { name: 'Bœuf bourguignon', quantity: 2 },
            { name: 'Pizza · Pepperoni', quantity: 1 },
          ],
          total: 3800,
          receivedAt: '11:00',
          state: 'awaiting-answer',
        },
      ]);
  });

  it('lists each order with its ID and the state it moved to', async () => {
    const accountId = await holdAnOrderToday(app, vendor, { payments, paymentAccounts });
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
    await app.get(Subscriptions).drain();
    await vendor.acceptOrder('market-1', 'order-1').expect(204);
    await app.get(Subscriptions).drain();

    const response = await vendor.todaysOrders('market-1').expect(200);

    expect(response.body).toEqual([expect.objectContaining({ orderId: 'order-1', state: 'accepted' })]);
  });

  it('lists each order with the name its customer gave', async () => {
    const accountId = await holdAnOrderToday(app, vendor, { payments, paymentAccounts, customerName: 'Marie' });
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
    await app.get(Subscriptions).drain();

    const response = await vendor.todaysOrders('market-1').expect(200);

    expect(response.body).toEqual([expect.objectContaining({ number: 1, customerName: 'Marie' })]);
  });
});
