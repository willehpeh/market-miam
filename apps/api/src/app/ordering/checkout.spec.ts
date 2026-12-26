import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { bootApiTestApp, fixedClock, testVendor } from '../testing/api-test-app';
import { VendorApi } from '../testing/vendor-api';
import { TERMS_OF_SALE, Visitor } from '../testing/visitor';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { legalIdentity } from '../testing/legal-identity';
import { TuesdayAtBelleville } from './tuesday-at-belleville';
import { TUESDAY } from '../testing/planned-tuesday';

describe('Starting a checkout over HTTP', () => {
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

  it('answers the address of the checkout started for a visitor’s basket, each line naming its variant by variantId, under the terms of sale they accepted, on the vendor’s account', async () => {
    const accountId = await belleville.openForOrders();
    await belleville.planTuesday();

    const response = await new Visitor(app)
      .startCheckout('acme', {
        marketId: 'market-1',
        basket: [
          { dishId: 'item-1', quantity: 2 },
          { dishId: 'item-2', variantId: 'Pepperoni', quantity: 1 },
        ],
      })
      .expect(200);

    expect(payments.checkoutAt(response.body.url)).toMatchObject({
      accountId,
      vendorId: 'acme-bakery',
      marketId: 'market-1',
      date: TUESDAY,
      lines: [
        { dishId: 'item-1', name: 'Bœuf bourguignon', quantity: 2, unitPrice: 1300 },
        { dishId: 'item-2', variantId: 'Pepperoni', name: 'Pizza', variant: 'Pepperoni', quantity: 1, unitPrice: 1200 },
      ],
      acceptedTermsOfSale: TERMS_OF_SALE,
    });
  });

  it('answers 503 while Stripe is unreachable', async () => {
    await belleville.openForOrders();
    await belleville.planTuesday();
    payments.goUnreachable();

    await new Visitor(app).startCheckout('acme', { marketId: 'market-1', basket: [{ dishId: 'item-1', quantity: 1 }] }).expect(503);
  });

  it('starts the checkout with the name its visitor gave', async () => {
    await belleville.openForOrders();
    await belleville.planTuesday();

    const response = await new Visitor(app)
      .startCheckout('acme', { marketId: 'market-1', basket: [{ dishId: 'item-1', quantity: 1 }], customerName: 'Marie' })
      .expect(200);

    expect(payments.checkoutAt(response.body.url)).toMatchObject({ customerName: 'Marie' });
  });

  it.each<[string, (vendor: VendorApi) => Promise<unknown>, object[]]>([
    ['closed', vendor => vendor.closeDay('market-1', TUESDAY).expect(200), [{ dishId: 'item-1', quantity: 1 }]],
    ['sold-out', vendor => vendor.markSoldOut('market-1', TUESDAY, 'item-1').expect(200), [{ dishId: 'item-1', quantity: 1 }]],
    ['paused', vendor => vendor.pauseTodaysOnlineOrders('market-1', 20).expect(204), [{ dishId: 'item-1', quantity: 1 }]],
    ['over-cap', async () => undefined, [{ dishId: 'item-1', quantity: 10 }]],
    ['not-taking-orders', vendor => vendor.provideLegalIdentity(legalIdentity('assujetti')).expect(200), [{ dishId: 'item-1', quantity: 1 }]],
  ])('answers 409 refused as %s', async (refused, arrange, basket) => {
    await belleville.openForOrders();
    await belleville.planTuesday();
    await arrange(vendor);
    await app.get(Subscriptions).drain();

    const response = await new Visitor(app).startCheckout('acme', { marketId: 'market-1', basket }).expect(409);

    expect(response.body).toEqual({ refused });
  });

  it('answers 409 refused as not-taking-orders while the vendor’s account takes no card payments', async () => {
    await belleville.openForOrders({ cardPayments: 'inactive' });
    await belleville.planTuesday();

    const response = await new Visitor(app)
      .startCheckout('acme', { marketId: 'market-1', basket: [{ dishId: 'item-1', quantity: 1 }] })
      .expect(409);

    expect(response.body).toEqual({ refused: 'not-taking-orders' });
  });

  it('answers 404 where no storefront is published at the subdomain', async () => {
    await new Visitor(app)
      .startCheckout('nobody', { marketId: 'market-1', basket: [{ dishId: 'item-1', quantity: 1 }] })
      .expect(404);
  });

  it('answers 400 for a malformed basket, which no working storefront sends', async () => {
    await belleville.openForOrders();
    await belleville.planTuesday();

    await new Visitor(app).startCheckout('acme', { marketId: 'market-1', basket: [] }).expect(400);
  });

  it('answers 400 for a name over 50 characters, which no working storefront sends', async () => {
    await belleville.openForOrders();
    await belleville.planTuesday();

    await new Visitor(app)
      .startCheckout('acme', { marketId: 'market-1', basket: [{ dishId: 'item-1', quantity: 1 }], customerName: 'M'.repeat(51) })
      .expect(400);
  });

  it.each<[string, string | undefined]>([
    ['without the terms of sale its visitor accepted', undefined],
    ['naming the terms of sale its visitor accepted other than by their text’s hash', 'yes'],
  ])('answers 400 for a checkout %s, which no working storefront sends', async (_, acceptedTermsOfSale) => {
    await belleville.openForOrders();
    await belleville.planTuesday();

    await new Visitor(app)
      .startCheckout('acme', { marketId: 'market-1', basket: [{ dishId: 'item-1', quantity: 1 }], acceptedTermsOfSale })
      .expect(400);
  });

  describe('once a visitor has made 60 attempts in ten minutes', () => {
    let visitor: Visitor;

    beforeEach(async () => {
      visitor = Visitor.at(app, '203.0.113.7');
      await visitor.sendMalformedCheckouts(60);
    });

    it('answers 429 to their next, whatever the answers to those 60, before asking for the storefront', async () => {
      await visitor.startCheckout('nobody', { marketId: 'market-1', basket: [{ dishId: 'item-1', quantity: 1 }] }).expect(429);
    });

    it('still answers them whether the vendor takes payments', async () => {
      await belleville.openForOrders();

      await visitor.ordering('acme').expect(200, { canTakePayments: true });
    });

    it('tells them when to try again', async () => {
      const response = await visitor.startCheckout('nobody', { marketId: 'market-1', basket: [] }).expect(429);

      expect(response.headers['retry-after']).toBe('600');
    });

    it('lets in another visitor, told apart by the address Cloudflare names', async () => {
      await Visitor.at(app, '198.51.100.4').startCheckout('nobody', { marketId: 'market-1', basket: [{ dishId: 'item-1', quantity: 1 }] }).expect(404);
    });

    it('takes no forged X-Forwarded-For for another visitor', async () => {
      await visitor.forgingForwardedFor('198.51.100.4').startCheckout('nobody', { marketId: 'market-1', basket: [] }).expect(429);
    });
  });

  it('counts every visitor Cloudflare names no address for as one', async () => {
    await new Visitor(app).sendMalformedCheckouts(60);

    await new Visitor(app).startCheckout('nobody', { marketId: 'market-1', basket: [{ dishId: 'item-1', quantity: 1 }] }).expect(429);
  });
});
