import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { bootApiTestApp, fixedClock, testVendor } from '../testing/api-test-app';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { TuesdayAtBelleville } from './tuesday-at-belleville';

describe('Today’s orders over HTTP', () => {
  let app: INestApplication;
  let vendor: VendorApi;
  let belleville: TuesdayAtBelleville;
  let payments: InMemoryPayments;
  let paymentAccounts: InMemoryPaymentAccounts;

  beforeEach(async () => {
    payments = new InMemoryPayments();
    paymentAccounts = new InMemoryPaymentAccounts();
    app = await bootApiTestApp({ clock: fixedClock, payments, paymentAccounts });
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
    belleville = new TuesdayAtBelleville(app, vendor, paymentAccounts, payments);
  });

  afterEach(async () => {
    await app.close();
  });

  it('lists the orders the vendor received today at a market', async () => {
    const accountId = await belleville.holdAnOrder();
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
    await app.get(Subscriptions).drain();

    await vendor
      .todaysOrders('market-1')
      .expect(200, [
        {
          orderId: 'order-1',
          number: 1,
          lines: [
            { name: 'Bœuf bourguignon', quantity: 2, dishId: 'item-1' },
            { name: 'Pizza · Pepperoni', quantity: 1, dishId: 'item-2', variantId: 'Pepperoni' },
          ],
          total: 3800,
          receivedAt: '11:00',
          answerBy: '11:15',
          state: 'awaiting-answer',
        },
      ]);
  });

  it('lists each order with its ID and the state it moved to', async () => {
    const accountId = await belleville.holdAnOrder();
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
    await app.get(Subscriptions).drain();
    await vendor.acceptOrder('market-1', 'order-1').expect(204);
    await app.get(Subscriptions).drain();

    const response = await vendor.todaysOrders('market-1').expect(200);

    expect(response.body).toEqual([expect.objectContaining({ orderId: 'order-1', state: 'accepted' })]);
  });

  it('lists each order with when it was accepted and handed over', async () => {
    await belleville.payAnOrder();
    await vendor.handOverWithoutCode('market-1', 'order-1').expect(204);
    await app.get(Subscriptions).drain();

    const response = await vendor.todaysOrders('market-1').expect(200);

    expect(response.body).toEqual([expect.objectContaining({ orderId: 'order-1', acceptedAt: '11:00', collectedAt: '11:00' })]);
  });

  it('lists each order with the name its customer gave', async () => {
    const accountId = await belleville.holdAnOrder({ customerName: 'Marie' });
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
    await app.get(Subscriptions).drain();

    const response = await vendor.todaysOrders('market-1').expect(200);

    expect(response.body).toEqual([expect.objectContaining({ number: 1, customerName: 'Marie' })]);
  });
});
