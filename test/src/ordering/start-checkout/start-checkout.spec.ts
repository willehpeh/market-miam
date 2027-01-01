import { createHash } from 'node:crypto';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import {
  BasketLineSnapshot,
  BasketOverCapError,
  BasketRefusedError,
  CustomerNameTooLongError,
  InMemoryPayments,
  InMemoryPublishedStorefronts,
  InMemoryTradingDays,
  MalformedBasketError,
  MerchantCannotTakePaymentsError,
  Merchants,
  OnlineOrdersPauses,
  RefusalReason,
  StartCheckout,
  StartCheckoutHandler,
  StorefrontAddresses,
  StorefrontNotPublishedError,
  TermsOfSaleNotAcceptedError,
} from '@market-miam/ordering';
import { EmptyValueError } from '@market-miam/common';
import { VatRate, VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { pausedUntil, pausedUntilResumed, pauseStream } from '../pause-events';
import { accountDisabled, accountEnabled, merchantStream, registrationConfirmed, registrationStarted } from '../merchant-events';

const TODAY = '2026-11-21';
const NOW = `${TODAY}T10:12:00.000Z`;
const TERMS_OF_SALE = createHash('sha256').update('Chez Marie’s terms of sale').digest('hex');
const MARGHERITA = { id: 'margherita-id', name: 'Margherita', unitPrice: 900 };
const PEPPERONI = { id: 'pepperoni-id', name: 'Pepperoni', unitPrice: 1200 };

describe('Start Checkout', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;
  let tradingDays: InMemoryTradingDays;
  let storefronts: InMemoryPublishedStorefronts;
  let handler: StartCheckoutHandler;

  beforeEach(() => {
    store = new InMemoryEventStore();
    store.seedWith(merchantStream(), [registrationStarted(), registrationConfirmed(), accountEnabled()], { vendorId: 'vendor-id' });
    payments = new InMemoryPayments();
    tradingDays = new InMemoryTradingDays();
    tradingDays.offer('dish-id', 'Dish', 1250);
    tradingDays.offer('another-dish-id', 'Another dish', 900);
    storefronts = new InMemoryPublishedStorefronts();
    storefronts.publishAt('acme-bakery', 'vendor-id');
    storefronts.publishAt('other-bakery', 'vendor-2');
    handler = new StartCheckoutHandler(storefronts, payments, tradingDays, new OnlineOrdersPauses(new VendorScopedEvents(store)), new Merchants(new VendorScopedEvents(store)), clockAt(TODAY, NOW), new StorefrontAddresses('https://{subdomain}.marketmiam.test'));
  });

  it('starts a checkout for a basket of today’s dishes, under the terms of sale its customer accepted, on the account of the vendor publishing at the subdomain, and answers its address', async () => {
    const address = await handler.execute(
      new StartCheckout(
        'acme-bakery',
        'market-id',
        [
          { dishId: 'dish-id', quantity: 2 },
          { dishId: 'another-dish-id', quantity: 1 },
        ],
        TERMS_OF_SALE,
      ),
    );

    expect(payments.checkoutAt(address)).toEqual({
      accountId: 'acct_test_1',
      orderId: expect.any(String),
      vendorId: 'vendor-id',
      marketId: 'market-id',
      date: TODAY,
      lines: [
        { dishId: 'dish-id', name: 'Dish', quantity: 2, unitPrice: 1250 },
        { dishId: 'another-dish-id', name: 'Another dish', quantity: 1, unitPrice: 900 },
      ],
      expiresAt: `${TODAY}T10:42:00.000Z`,
      acceptedTermsOfSale: TERMS_OF_SALE,
      successAddress: expect.any(String),
      cancelAddress: 'https://acme-bakery.marketmiam.test/panier',
    });
  });

  it('sends a customer who leaves Stripe’s page without paying back to the basket of the storefront they came from', async () => {
    const address = await handler.execute(
      new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'dish-id', quantity: 1 }], TERMS_OF_SALE),
    );

    expect(payments.checkoutAt(address)?.cancelAddress).toBe('https://acme-bakery.marketmiam.test/panier');
  });

  it('sends a customer whose card is held to their own order’s page, on the storefront they came from', async () => {
    const address = await handler.execute(
      new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'dish-id', quantity: 1 }], TERMS_OF_SALE),
    );

    const checkout = payments.checkoutAt(address);
    expect(checkout?.successAddress).toBe(`https://acme-bakery.marketmiam.test/commande/market-id/${TODAY}/${checkout?.orderId}`);
  });

  it('puts the customer’s name on Stripe’s page with the order', async () => {
    const address = await handler.execute(
      new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'dish-id', quantity: 1 }], TERMS_OF_SALE, 'Marie'),
    );

    expect(payments.checkoutAt(address)).toMatchObject({ customerName: 'Marie' });
  });

  it('treats a blank name as no name', async () => {
    const address = await handler.execute(
      new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'dish-id', quantity: 1 }], TERMS_OF_SALE, '   '),
    );

    expect(payments.checkoutAt(address)?.customerName).toBeUndefined();
  });

  it('trims the customer’s name', async () => {
    const address = await handler.execute(
      new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'dish-id', quantity: 1 }], TERMS_OF_SALE, '  Marie '),
    );

    expect(payments.checkoutAt(address)?.customerName).toBe('Marie');
  });

  it('refuses a name longer than 50 characters', async () => {
    const tooLong = 'M'.repeat(51);

    await expect(
      handler.execute(new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'dish-id', quantity: 1 }], TERMS_OF_SALE, tooLong)),
    ).rejects.toThrow(CustomerNameTooLongError);
  });

  it('accepts a name of exactly 50 characters once trimmed', async () => {
    const fifty = 'M'.repeat(50);

    const address = await handler.execute(
      new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'dish-id', quantity: 1 }], TERMS_OF_SALE, ` ${fifty} `),
    );

    expect(payments.checkoutAt(address)?.customerName).toBe(fifty);
  });

  it('refuses a checkout at a subdomain where no storefront is published', async () => {
    await expect(
      handler.execute(new StartCheckout('nobody-bakery', 'market-id', [{ dishId: 'dish-id', quantity: 1 }], TERMS_OF_SALE)),
    ).rejects.toThrow(StorefrontNotPublishedError);
  });

  it('refuses a checkout naming no subdomain', async () => {
    await expect(
      handler.execute(new StartCheckout(' ', 'market-id', [{ dishId: 'dish-id', quantity: 1 }], TERMS_OF_SALE)),
    ).rejects.toThrow(EmptyValueError);
  });

  it('refuses a checkout naming no market', async () => {
    await expect(
      handler.execute(new StartCheckout('acme-bakery', '', [{ dishId: 'dish-id', quantity: 1 }], TERMS_OF_SALE)),
    ).rejects.toThrow(EmptyValueError);
  });

  it.each<[string, DomainEvent[]]>([
    ['has no payment account', []],
    ['is still registering its account', [registrationStarted()]],
    ['has an account not yet taking card payments', [registrationStarted(), registrationConfirmed()]],
    [
      'had its account disabled',
      [registrationStarted(), registrationConfirmed(), accountEnabled(), accountDisabled()],
    ],
  ])('refuses to start a checkout when the vendor %s', async (_, history) => {
    store.seedWith(merchantStream('vendor-2'), history, { vendorId: 'vendor-2' });

    await expect(
      handler.execute(new StartCheckout('other-bakery', 'market-id', [{ dishId: 'dish-id', quantity: 1 }], TERMS_OF_SALE)),
    ).rejects.toThrow(MerchantCannotTakePaymentsError);
  });

  const givenOnlineOrdersPaused = (): void => store.seedWith(pauseStream(), [pausedUntilResumed()], { vendorId: 'vendor-id' });

  it.each<[RefusalReason, string, (days: InMemoryTradingDays) => void]>([
    ['not-yet-open', 'before its market opens', days => days.beforeOpening()],
    ['closed', 'once the vendor has closed it by hand', days => days.close()],
    ['ended', 'once its market has ended', days => days.end()],
    ['closed', 'when no schedule puts the vendor at the market today', days => days.unschedule()],
    ['sold-out', 'once one of its dishes has sold out', days => days.markSoldOut('another-dish-id')],
    ['sold-out', 'once one of its dishes has left the menu', days => days.takeOffMenu('another-dish-id')],
    ['not-taking-orders', 'from a vendor who has declared no VAT regime', days => days.withoutVatRegime()],
    ['not-taking-orders', 'from a vendor who charges VAT and has set no usual rate', days => days.withoutUsualVatRate()],
    ['paused', 'while the vendor has paused online orders', () => givenOnlineOrdersPaused()],
    ['paused', 'while a timed pause, as one counted from the market’s opening, has yet to end', () => store.seedWith(pauseStream(), [pausedUntil(`${TODAY}T10:15:00.000Z`)], { vendorId: 'vendor-id' })],
    ['paused', 'while paused, before a dish sold out', days => { givenOnlineOrdersPaused(); days.markSoldOut('another-dish-id'); }],
    ['not-taking-orders', 'while taking no orders, before a pause', days => { givenOnlineOrdersPaused(); days.withoutVatRegime(); }],
  ])('refuses the basket as %s %s', async (reason, _, arrange) => {
    arrange(tradingDays);

    const refusal = handler.execute(
      new StartCheckout(
        'acme-bakery',
        'market-id',
        [
          { dishId: 'dish-id', quantity: 1 },
          { dishId: 'another-dish-id', quantity: 1 },
        ],
        TERMS_OF_SALE,
      ),
    );

    await expect(refusal).rejects.toThrow(BasketRefusedError);
    await expect(refusal).rejects.toMatchObject({ reason });
  });

  it('refuses a basket costing 120 € or more', async () => {
    tradingDays.offer('dish-id', 'Dish', 4000);

    await expect(
      handler.execute(new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'dish-id', quantity: 3 }], TERMS_OF_SALE)),
    ).rejects.toThrow(BasketOverCapError);
  });

  it('starts a checkout for a basket costing exactly 119,99 €', async () => {
    tradingDays.offer('dish-id', 'Dish', 11999);

    const address = await handler.execute(
      new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'dish-id', quantity: 1 }], TERMS_OF_SALE),
    );

    expect(payments.checkoutAt(address)).toMatchObject({ lines: [{ dishId: 'dish-id', quantity: 1, unitPrice: 11999 }] });
  });

  it.each<[string, BasketLineSnapshot[]]>([
    ['an empty basket', []],
    ['a basket asking for none of a dish', [{ dishId: 'dish-id', quantity: 0 }]],
  ])('refuses %s as malformed', async (_, basket) => {
    await expect(handler.execute(new StartCheckout('acme-bakery', 'market-id', basket, TERMS_OF_SALE))).rejects.toThrow(
      MalformedBasketError,
    );
  });

  it('refuses a basket line naming no dish as malformed', async () => {
    await expect(
      handler.execute(new StartCheckout('acme-bakery', 'market-id', [{ dishId: '', quantity: 1 }], TERMS_OF_SALE)),
    ).rejects.toThrow(EmptyValueError);
  });

  it('refuses a basket line naming an empty variant ID as malformed', async () => {
    tradingDays.offerVariants('pizza-id', 'Pizza', [MARGHERITA]);

    await expect(
      handler.execute(new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'pizza-id', variantId: '', quantity: 1 }], TERMS_OF_SALE)),
    ).rejects.toThrow(EmptyValueError);
  });

  it('refuses a malformed basket as malformed whatever the day, before asking whether it would sell', async () => {
    tradingDays.close();

    await expect(handler.execute(new StartCheckout('acme-bakery', 'market-id', [], TERMS_OF_SALE))).rejects.toThrow(MalformedBasketError);
  });

  it.each<[string, BasketLineSnapshot]>([
    ['a dish with variants and none chosen', { dishId: 'pizza-id', quantity: 1 }],
    ['a variant ID the dish doesn’t offer', { dishId: 'pizza-id', variantId: 'calzone-id', quantity: 1 }],
    ['a variant by its name rather than its ID', { dishId: 'pizza-id', variantId: 'Margherita', quantity: 1 }],
    ['a variant on a dish without any', { dishId: 'dish-id', variantId: 'large-id', quantity: 1 }],
  ])('refuses as sold-out a basket naming %s', async (_, line) => {
    tradingDays.offerVariants('pizza-id', 'Pizza', [MARGHERITA]);

    const refusal = handler.execute(new StartCheckout('acme-bakery', 'market-id', [line], TERMS_OF_SALE));

    await expect(refusal).rejects.toThrow(BasketRefusedError);
    await expect(refusal).rejects.toMatchObject({ reason: 'sold-out' });
  });

  it('refuses as sold-out a basket naming a variant sold out, while another variant of the dish sells', async () => {
    tradingDays.offerVariants('pizza-id', 'Pizza', [MARGHERITA, PEPPERONI]);
    tradingDays.markVariantSoldOut('pizza-id', 'pepperoni-id');

    const refusal = handler.execute(new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'pizza-id', variantId: 'pepperoni-id', quantity: 1 }], TERMS_OF_SALE));
    const address = await handler.execute(
      new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'pizza-id', variantId: 'margherita-id', quantity: 1 }], TERMS_OF_SALE),
    );

    await expect(refusal).rejects.toMatchObject({ reason: 'sold-out' });
    expect(payments.checkoutAt(address)).toMatchObject({ lines: [{ dishId: 'pizza-id', variantId: 'margherita-id', variant: 'Margherita', unitPrice: 900 }] });
  });

  it.each<[string, string]>([
    ['nothing', ''],
    ['a yes rather than the hash of their text', 'yes'],
  ])('refuses a checkout naming %s as the terms of sale its customer accepted', async (_, acceptedTermsOfSale) => {
    await expect(
      handler.execute(new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'dish-id', quantity: 1 }], acceptedTermsOfSale)),
    ).rejects.toThrow(TermsOfSaleNotAcceptedError);
  });

  it('gives each checkout a new order ID', async () => {
    const basket = [{ dishId: 'dish-id', quantity: 1 }];

    const first = await handler.execute(new StartCheckout('acme-bakery', 'market-id', basket, TERMS_OF_SALE));
    const second = await handler.execute(new StartCheckout('acme-bakery', 'market-id', basket, TERMS_OF_SALE));

    expect(payments.checkoutAt(first)?.orderId).not.toEqual(payments.checkoutAt(second)?.orderId);
  });

  it('records nothing, an order existing only once Stripe holds its card', async () => {
    await handler.execute(new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'dish-id', quantity: 1 }], TERMS_OF_SALE));

    expect(store.newEvents()).toEqual([]);
  });

  it('prices a variant chosen by its ID, the line carrying the ID and the variant’s name from the trading day', async () => {
    tradingDays.offerVariants('pizza-id', 'Pizza', [MARGHERITA, PEPPERONI]);

    const address = await handler.execute(
      new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'pizza-id', variantId: 'pepperoni-id', quantity: 1 }], TERMS_OF_SALE),
    );

    expect(payments.checkoutAt(address)).toMatchObject({
      lines: [{ dishId: 'pizza-id', variantId: 'pepperoni-id', variant: 'Pepperoni', quantity: 1, unitPrice: 1200 }],
    });
  });

  it('prices each line with its dish’s VAT rate, in basis points', async () => {
    tradingDays.offer('dish-id', 'Dish', 1250, VatRate.fromBasisPoints(550));

    const address = await handler.execute(
      new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'dish-id', quantity: 1 }], TERMS_OF_SALE),
    );

    expect(payments.checkoutAt(address)).toMatchObject({
      lines: [{ dishId: 'dish-id', quantity: 1, unitPrice: 1250, vatBasisPoints: 550 }],
    });
  });

  it('takes the order of a vendor under the franchise en base, who sets no VAT rate', async () => {
    tradingDays.underTheFranchiseEnBase();
    tradingDays.withoutUsualVatRate();

    const address = await handler.execute(
      new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'dish-id', quantity: 1 }], TERMS_OF_SALE),
    );

    expect(payments.checkoutAt(address)).toMatchObject({ lines: [{ dishId: 'dish-id', quantity: 1 }] });
  });

  it('gives no VAT rate to the lines of a vendor under the franchise en base who set rates before declaring it', async () => {
    tradingDays.offer('dish-id', 'Dish', 1250, VatRate.fromBasisPoints(550));
    tradingDays.underTheFranchiseEnBase();

    const address = await handler.execute(
      new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'dish-id', quantity: 1 }], TERMS_OF_SALE),
    );

    expect(payments.checkoutAt(address)).toMatchObject({
      lines: [expect.not.objectContaining({ vatBasisPoints: expect.anything() })],
    });
  });

  it('prices each line of a dish with variants with the dish’s VAT rate', async () => {
    tradingDays.offerVariants('pizza-id', 'Pizza', [MARGHERITA, PEPPERONI], VatRate.fromBasisPoints(1000));

    const address = await handler.execute(
      new StartCheckout('acme-bakery', 'market-id', [{ dishId: 'pizza-id', variantId: 'pepperoni-id', quantity: 1 }], TERMS_OF_SALE),
    );

    expect(payments.checkoutAt(address)).toMatchObject({
      lines: [{ dishId: 'pizza-id', variantId: 'pepperoni-id', variant: 'Pepperoni', quantity: 1, unitPrice: 1200, vatBasisPoints: 1000 }],
    });
  });
});
