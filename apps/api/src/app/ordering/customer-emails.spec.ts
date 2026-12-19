import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryCustomerEmails, InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { bootApiTestApp, fixedClock, testVendor } from '../testing/api-test-app';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { TUESDAY } from '../testing/planned-tuesday';
import { customerEmail, TuesdayAtBelleville } from './tuesday-at-belleville';

describe('Emailing customers', () => {
  let app: INestApplication;
  let emails: InMemoryCustomerEmails;
  let belleville: TuesdayAtBelleville;
  let vendor: VendorApi;

  beforeEach(async () => {
    const payments = new InMemoryPayments();
    const paymentAccounts = new InMemoryPaymentAccounts();
    emails = new InMemoryCustomerEmails();
    app = await bootApiTestApp({ clock: fixedClock, payments, paymentAccounts, customerEmails: emails });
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
});
