import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { bootApiTestApp, FIXED_NOW, fixedClock, testVendor } from '../testing/api-test-app';
import { EventLog } from '../testing/event-log';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { TUESDAY } from '../testing/belleville-tuesday';
import { TuesdayAtBelleville } from './tuesday-at-belleville';

describe('Closing the day over HTTP, for Ordering', () => {
  let app: INestApplication;
  let vendor: VendorApi;
  let accountId: string;

  beforeEach(async () => {
    const payments = new InMemoryPayments();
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

  it('refuses each order awaiting an answer, accepting it then answering 409 refused-by-closing', async () => {
    await vendor.closeDay('market-1', TUESDAY).expect(200);
    await drain();

    expect(await new EventLog(app).ofType('OrderRefusedByClosing')).toEqual([
      expect.objectContaining({
        payload: {
          vendorId: 'acme-bakery',
          orderId: 'order-1',
          marketId: 'market-1',
          date: TUESDAY,
          paymentId: 'pi_test_1',
          accountId,
          refusedAt: FIXED_NOW,
        },
      }),
    ]);
    await vendor.acceptOrder('market-1', 'order-1').expect(409, { refused: 'refused-by-closing' });
  });

  it('records the day reopened on its book when the vendor reopens it', async () => {
    await vendor.closeDay('market-1', TUESDAY).expect(200);
    await drain();

    await vendor.reopenDay('market-1', TUESDAY).expect(200);
    await drain();

    expect(await new EventLog(app).ofType('DayReopened')).toEqual([
      expect.objectContaining({
        payload: { vendorId: 'acme-bakery', marketId: 'market-1', date: TUESDAY, reopenedAt: FIXED_NOW },
      }),
    ]);
  });
});
