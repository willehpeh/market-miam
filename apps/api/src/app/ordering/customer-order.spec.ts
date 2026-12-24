import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { apiTestModule, FIXED_NOW, startApp, testVendor } from '../testing/api-test-app';
import { EventLog } from '../testing/event-log';
import { FakeClock } from '../testing/fake-clock';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { Visitor } from '../testing/visitor';
import { TuesdayAtBelleville } from './tuesday-at-belleville';
import { TUESDAY } from '../testing/planned-tuesday';

describe('The customer’s order over HTTP', () => {
  let app: INestApplication;
  let vendor: VendorApi;
  let customer: Visitor;
  let accountId: string;
  let clock: FakeClock;

  beforeEach(async () => {
    clock = new FakeClock(FIXED_NOW);
    const payments = new InMemoryPayments();
    const paymentAccounts = new InMemoryPaymentAccounts();
    app = await startApp(apiTestModule({ clock, payments, paymentAccounts }));
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
    accountId = await new TuesdayAtBelleville(app, vendor, paymentAccounts, payments).holdAnOrder();
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
    customer = Visitor.at(app, '203.0.113.7');
  });

  afterEach(async () => {
    await app.close();
  });

  it('answers an order’s state, deadline, lines and total, 200', async () => {
    await customer.order('acme', 'market-1', TUESDAY, 'order-1').expect(200, {
      state: 'awaiting-answer',
      answerBy: '2026-06-23T09:15:00.000Z',
      minutesToAnswer: 15,
      lines: [
        { name: 'Bœuf bourguignon', quantity: 2, total: 2600 },
        { name: 'Pizza', variant: 'Pepperoni', quantity: 1, total: 1200 },
      ],
      total: 3800,
    });
  });

  it.each([
    ['an order the book never placed', 'acme', 'order-2'],
    ['a storefront not published', 'nobody', 'order-1'],
  ])('answers 404 to %s', async (_, subdomain, orderId) => {
    await customer.order(subdomain, 'market-1', TUESDAY, orderId).expect(404);
  });

  it('records an order cancelled, answering 204', async () => {
    await customer.cancelOrder('acme', 'market-1', TUESDAY, 'order-1').expect(204);

    expect(await new EventLog(app).ofType('OrderCancelled')).toEqual([
      expect.objectContaining({
        payload: {
          orderId: 'order-1',
          marketId: 'market-1',
          date: TUESDAY,
          paymentId: 'pi_test_1',
          accountId,
          cancelledAt: FIXED_NOW,
        },
      }),
    ]);
  });

  it('answers 409 to cancelling an order accepted', async () => {
    await vendor.acceptOrder('market-1', 'order-1').expect(204);

    await customer.cancelOrder('acme', 'market-1', TUESDAY, 'order-1').expect(409, { refused: 'already-accepted' });
  });

  it('answers 409 with the order’s reason to cancelling an order closed', async () => {
    clock.moveTo('2026-06-23T09:16:00.000Z');

    await customer.cancelOrder('acme', 'market-1', TUESDAY, 'order-1').expect(409, { refused: 'expired' });
  });

  it('answers 429 past 300 calls in 10 minutes from one visitor, the status query and the cancel counted together, Check out’s attempts apart', async () => {
    for (let call = 1; call <= 150; call++) {
      await customer.order('acme', 'market-1', TUESDAY, 'order-1').expect(200);
      await customer.cancelOrder('acme', 'market-1', TUESDAY, 'order-1').expect(204);
    }

    await customer.order('acme', 'market-1', TUESDAY, 'order-1').expect(429);
    await customer.startCheckout('nobody', { marketId: 'market-1', basket: [] }).expect(400);
  });
});
