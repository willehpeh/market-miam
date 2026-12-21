import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { Subject } from 'rxjs';
import { InMemoryCustomerEmails, InMemoryPaymentAccounts, InMemoryPayments, PaymentAccountId, PaymentId } from '@market-miam/ordering';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { apiTestModule, FIXED_NOW, startApp, testVendor } from '../testing/api-test-app';
import { FakeClock } from '../testing/fake-clock';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { TUESDAY } from '../testing/planned-tuesday';
import { customerEmail, TuesdayAtBelleville } from './tuesday-at-belleville';
import { UNCOLLECTED_ORDERS_SWEEP_TICKS } from './uncollected-orders-sweep';

const AFTER_THE_DAYS_END = '2026-06-23T12:31:00.000Z';

describe('Emailing customers', () => {
  let app: INestApplication;
  let emails: InMemoryCustomerEmails;
  let belleville: TuesdayAtBelleville;
  let vendor: VendorApi;
  let clock: FakeClock;
  let sweepTicks: Subject<void>;
  let payments: InMemoryPayments;

  beforeEach(async () => {
    payments = new InMemoryPayments();
    const paymentAccounts = new InMemoryPaymentAccounts();
    emails = new InMemoryCustomerEmails();
    clock = new FakeClock(FIXED_NOW);
    sweepTicks = new Subject<void>();
    app = await startApp(
      apiTestModule({ clock, payments, paymentAccounts, customerEmails: emails }).overrideProvider(UNCOLLECTED_ORDERS_SWEEP_TICKS).useValue(sweepTicks),
    );
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
    belleville = new TuesdayAtBelleville(app, vendor, paymentAccounts, payments);
  });

  afterEach(async () => {
    await app.close();
  });

  it('tells the customer of an order placed that the stall received it, and where to follow it', async () => {
    const accountId = await belleville.holdAnOrder();

    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
    await app.get(Subscriptions).drain();

    expect(emails.sent()).toEqual([
      expect.objectContaining({
        orderId: 'order-1',
        to: customerEmail,
        stall: expect.objectContaining({ market: 'Marché de Belleville', replyTo: 'contact@chez-marie.fr' }),
        statusPage: `https://acme.marketmiam.test/commande/market-1/${TUESDAY}/order-1`,
      }),
    ]);
  });

  it('tells the customer of an order refused that it ended', async () => {
    const accountId = await belleville.holdAnOrder();
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);

    await vendor.refuseOrder('market-1', 'order-1').expect(204);
    await app.get(Subscriptions).drain();

    expect(emails.sent()).toContainEqual(expect.objectContaining({ orderId: 'order-1', to: customerEmail, reason: 'refused' }));
  });

  it('emails the customer of an order paid its code', async () => {
    const { code } = await belleville.payAnOrder();

    await app.get(Subscriptions).drain();

    expect(emails.sent()).toContainEqual(expect.objectContaining({ orderId: 'order-1', to: customerEmail, code }));
  });

  it.each([
    { kind: 'order-handed-over-without-code', after: () => vendor.handOverWithoutCode('market-1', 'order-1').expect(204) },
    { kind: 'order-left-uncollected', after: () => { clock.moveTo(AFTER_THE_DAYS_END); sweepTicks.next(); } },
  ])('emails the customer of an order paid then $kind', async ({ kind, after }) => {
    await belleville.payAnOrder();
    await app.get(Subscriptions).drain();

    await after();
    await app.get(Subscriptions).drain();

    expect(emails.sent(kind)).toEqual([expect.objectContaining({ orderId: 'order-1', to: customerEmail })]);
  });

  it('emails the customer of an order collected with its code a receipt naming its seller as Vendors holds it', async () => {
    const { code } = await belleville.payAnOrder();
    await app.get(Subscriptions).drain();

    await vendor.enterCode('market-1', code).expect(200);
    await app.get(Subscriptions).drain();

    expect(emails.sent('receipt-issued')).toEqual([
      expect.objectContaining({
        orderId: 'order-1',
        to: customerEmail,
        seller: { legalName: 'Chez Marie SARL', address: '12 rue des Halles, 92330 Sceaux', siret: '73282932000074' },
      }),
    ]);
  });

  it('emails the customer of an order paid then refunded in full from Stripe’s Dashboard that it was refunded', async () => {
    const { accountId } = await belleville.payAnOrder();
    await app.get(Subscriptions).drain();
    await payments.refund(new PaymentAccountId(accountId), new PaymentId('pi_test_1'));

    await new StripeEvents(app).refundChanged('evt_test_4', 'v1.refund.updated', payments.refundOf(new PaymentId('pi_test_1')).value(), accountId).expect(200);
    await app.get(Subscriptions).drain();

    expect(emails.sent('order-refunded')).toEqual([expect.objectContaining({ orderId: 'order-1', to: customerEmail, refundId: 're_1' })]);
  });
});
