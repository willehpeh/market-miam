import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { TokenVerifier } from '@market-miam/auth';
import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { apiTestModule, FIXED_NOW, startApp, testVendor } from '../testing/api-test-app';
import { EventLog } from '../testing/event-log';
import { FakeClock } from '../testing/fake-clock';
import { FakeTokenVerifier } from '../testing/fake-token-verifier';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { acceptedTermsOfSale, customerEmail, lines, TuesdayAtBelleville } from './tuesday-at-belleville';
import { TUESDAY } from '../testing/planned-tuesday';

describe('The vendor’s answer over HTTP', () => {
  let app: INestApplication;
  let vendor: VendorApi;
  let belleville: TuesdayAtBelleville;
  let payments: InMemoryPayments;
  let paymentAccounts: InMemoryPaymentAccounts;
  let accountId: string;
  let clock: FakeClock;

  beforeEach(async () => {
    clock = new FakeClock(FIXED_NOW);
    payments = new InMemoryPayments();
    paymentAccounts = new InMemoryPaymentAccounts();
    app = await startApp(
      apiTestModule({ clock, payments, paymentAccounts }).overrideProvider(TokenVerifier).useValue(new FakeTokenVerifier()),
    );
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
    belleville = new TuesdayAtBelleville(app, vendor, paymentAccounts, payments);
    accountId = await belleville.holdAnOrder();
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
  });

  afterEach(async () => {
    await app.close();
  });

  it('records an order accepted, answering 204', async () => {
    await vendor.acceptOrder('market-1', 'order-1').expect(204);

    expect(await new EventLog(app).ofType('OrderAccepted')).toEqual([
      expect.objectContaining({
        payload: {
          vendorId: 'acme-bakery',
          orderId: 'order-1',
          marketId: 'market-1',
          date: TUESDAY,
          paymentId: 'pi_test_1',
          accountId,
          acceptedAt: FIXED_NOW,
        },
      }),
    ]);
  });

  it('records an order refused, answering 204', async () => {
    await vendor.refuseOrder('market-1', 'order-1').expect(204);

    expect(await new EventLog(app).ofType('OrderRefused')).toEqual([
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
  });

  it('records two orders accepted at once, answering both 204', async () => {
    payments.complete('cs_test_2', {
      vendorId: 'acme-bakery',
      order: { orderId: 'order-2', marketId: 'market-1', date: TUESDAY, lines, paymentId: 'pi_test_2', acceptedTermsOfSale, customerEmail },
    });
    await new StripeEvents(app).checkoutCompleted('evt_test_3', 'cs_test_2', accountId).expect(200);
    app.get(InMemoryEventStore).answerLoadsTogether(2);

    await Promise.all([
      vendor.acceptOrder('market-1', 'order-1').expect(204),
      vendor.acceptOrder('market-1', 'order-2').expect(204),
    ]);

    const accepted = await new EventLog(app).ofType('OrderAccepted');
    expect(accepted.map(({ payload }) => payload['orderId']).sort()).toEqual(['order-1', 'order-2']);
  });

  it('records two orders refused at once, answering both 204', async () => {
    payments.complete('cs_test_2', {
      vendorId: 'acme-bakery',
      order: { orderId: 'order-2', marketId: 'market-1', date: TUESDAY, lines, paymentId: 'pi_test_2', acceptedTermsOfSale, customerEmail },
    });
    await new StripeEvents(app).checkoutCompleted('evt_test_3', 'cs_test_2', accountId).expect(200);
    app.get(InMemoryEventStore).answerLoadsTogether(2);

    await Promise.all([
      vendor.refuseOrder('market-1', 'order-1').expect(204),
      vendor.refuseOrder('market-1', 'order-2').expect(204),
    ]);

    const refused = await new EventLog(app).ofType('OrderRefused');
    expect(refused.map(({ payload }) => payload['orderId']).sort()).toEqual(['order-1', 'order-2']);
  });

  it('answers 404 to an answer on an order the book never placed', async () => {
    await vendor.acceptOrder('market-1', 'order-2').expect(404);
  });

  it('answers 404 to an answer on another vendor’s order', async () => {
    await new VendorApi(app, 'another-vendor', 'owner@another.test').acceptOrder('market-1', 'order-1').expect(404);
  });

  it('answers 409 to refusing an order already accepted', async () => {
    await vendor.acceptOrder('market-1', 'order-1').expect(204);

    await vendor.refuseOrder('market-1', 'order-1').expect(409, { refused: 'already-accepted' });
  });

  it('answers 409 with the order’s reason to an answer on an order closed', async () => {
    clock.moveTo('2026-06-23T09:11:00.000Z');

    await vendor.acceptOrder('market-1', 'order-1').expect(409, { refused: 'expired' });
  });
});
