import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { bootApiTestApp, FIXED_NOW, fixedClock, testVendor } from '../testing/api-test-app';
import { EventLog } from '../testing/event-log';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { Visitor } from '../testing/visitor';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { TUESDAY } from '../testing/planned-tuesday';
import { TuesdayAtBelleville } from './tuesday-at-belleville';

describe('A dish marked sold out over HTTP, for Ordering', () => {
  let app: INestApplication;
  let vendor: VendorApi;
  let accountId: string;
  let payments: InMemoryPayments;

  beforeEach(async () => {
    payments = new InMemoryPayments();
    const paymentAccounts = new InMemoryPaymentAccounts();
    app = await bootApiTestApp({ clock: fixedClock, payments, paymentAccounts });
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
    accountId = await new TuesdayAtBelleville(app, vendor, paymentAccounts, payments).holdAnOrder();
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
  });

  afterEach(async () => {
    await app.close();
  });

  const drain = () => app.get(Subscriptions).drain();

  it('refuses the customer’s waiting order when the vendor marks one of its dishes sold out, and tells the customer which', async () => {
    await vendor.markSoldOut('market-1', TUESDAY, 'item-1').expect(200);
    await drain();

    expect(await new EventLog(app).ofType('OrderRefusedForSoldOutDish')).toEqual([
      expect.objectContaining({
        payload: {
          orderId: 'order-1',
          marketId: 'market-1',
          date: TUESDAY,
          paymentId: 'pi_test_1',
          accountId,
          soldOut: { dishId: 'item-1', name: 'Bœuf bourguignon' },
          refusedAt: FIXED_NOW,
        },
      }),
    ]);
    const order = (await new Visitor(app).order('acme', 'market-1', TUESDAY, 'order-1').expect(200)).body;
    expect(order).toMatchObject({ state: 'refused', soldOut: { name: 'Bœuf bourguignon' } });
    expect(payments.releasedHolds()).toEqual([{ accountId, paymentId: 'pi_test_1' }]);
  });
});
