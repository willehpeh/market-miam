import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments, PaymentAccountId, PaymentId } from '@market-miam/ordering';
import { TokenVerifier } from '@market-miam/auth';
import { apiTestModule, FIXED_NOW, fixedClock, startApp, testVendor } from '../testing/api-test-app';
import { FakeTokenVerifier } from '../testing/fake-token-verifier';
import { StripeEvents } from '../testing/stripe-events';
import { EventLog } from '../testing/event-log';
import { VendorApi } from '../testing/vendor-api';
import { TuesdayAtBelleville } from './tuesday-at-belleville';
import { TUESDAY } from '../testing/planned-tuesday';

describe('At the stall over HTTP', () => {
  let app: INestApplication;
  let vendor: VendorApi;
  let belleville: TuesdayAtBelleville;
  let payments: InMemoryPayments;

  beforeEach(async () => {
    payments = new InMemoryPayments();
    const paymentAccounts = new InMemoryPaymentAccounts();
    app = await startApp(
      apiTestModule({ clock: fixedClock, payments, paymentAccounts }).overrideProvider(TokenVerifier).useValue(new FakeTokenVerifier()),
    );
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
    belleville = new TuesdayAtBelleville(app, vendor, paymentAccounts, payments);
  });

  afterEach(async () => {
    await app.close();
  });

  it('collects the order whose code the vendor enters, answering 200 with its number, lines and first name', async () => {
    const { code } = await belleville.payAnOrder({ customerName: 'Léa' });

    await vendor.enterCode('market-1', code).expect(200, {
      outcome: 'collected',
      order: {
        number: 1,
        lines: [
          { name: 'Bœuf bourguignon', quantity: 2, dishId: 'item-1' },
          { name: 'Pizza · Pepperoni', quantity: 1, dishId: 'item-2', variantId: 'Pepperoni' },
        ],
        customerName: 'Léa',
      },
    });

    expect(await new EventLog(app).ofType('OrderCollected')).toEqual([
      expect.objectContaining({
        payload: { orderId: 'order-1', marketId: 'market-1', date: TUESDAY, collectedAt: FIXED_NOW },
      }),
    ]);
  });

  it('answers 200 to a code matching no paid order, the mismatch recorded', async () => {
    await belleville.openForOrders();
    await belleville.planTuesday();

    await vendor.enterCode('market-1', '123456').expect(200, { outcome: 'unmatched' });

    expect(await new EventLog(app).ofType('UnmatchedCodeEntered')).toEqual([
      expect.objectContaining({ payload: { marketId: 'market-1', date: TUESDAY, enteredAt: FIXED_NOW } }),
    ]);
  });

  it('answers 400 to a code not six digits, recording nothing', async () => {
    await belleville.openForOrders();
    await belleville.planTuesday();

    await vendor.enterCode('market-1', '12345').expect(400);

    expect(await new EventLog(app).ofType('UnmatchedCodeEntered')).toEqual([]);
  });

  it('answers 429 with Retry-After past 20 code entries a minute from one vendor, recording nothing, the codeless hand-over not counted, another vendor apart', async () => {
    await belleville.openForOrders();
    await belleville.planTuesday();
    for (let handOver = 1; handOver <= 20; handOver++) {
      await vendor.handOverWithoutCode('market-1', 'order-1');
    }
    for (let entry = 1; entry <= 20; entry++) {
      await vendor.enterCode('market-1', '123456').expect(200);
    }

    await vendor.enterCode('market-1', '123456').expect(429).expect('Retry-After', '60');

    expect(await new EventLog(app).ofType('UnmatchedCodeEntered')).toHaveLength(20);
    await new VendorApi(app, 'another-vendor', 'owner@another.test').enterCode('market-1', '123456').expect(200);
  });

  it('hands a paid order over without its code, answering 204', async () => {
    await belleville.payAnOrder();

    await vendor.handOverWithoutCode('market-1', 'order-1').expect(204);

    expect(await new EventLog(app).ofType('OrderCollectedWithoutCode')).toEqual([
      expect.objectContaining({
        payload: { orderId: 'order-1', marketId: 'market-1', date: TUESDAY, collectedAt: FIXED_NOW },
      }),
    ]);
  });

  it('answers 404 to a codeless hand-over of an order the book never placed, and of another vendor’s', async () => {
    await belleville.payAnOrder();

    await vendor.handOverWithoutCode('market-1', 'order-2').expect(404);
    await new VendorApi(app, 'another-vendor', 'owner@another.test').handOverWithoutCode('market-1', 'order-1').expect(404);
  });

  it('answers 409 to a codeless hand-over of an order not paid, saying so', async () => {
    const accountId = await belleville.holdAnOrder();
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);

    await vendor.handOverWithoutCode('market-1', 'order-1').expect(409, { refused: 'not-paid' });
  });

  it('answers 409 with the order’s reason to a codeless hand-over of an order ended, refunded in full through Stripe’s refund events', async () => {
    const { accountId } = await belleville.payAnOrder();
    await payments.refund(new PaymentAccountId(accountId), new PaymentId('pi_test_1'));
    await new StripeEvents(app).refundChanged('evt_test_4', 'v1.refund.created', payments.refundOf(new PaymentId('pi_test_1')).value(), accountId).expect(200);

    await vendor.handOverWithoutCode('market-1', 'order-1').expect(409, { refused: 'refunded' });
  });
});
