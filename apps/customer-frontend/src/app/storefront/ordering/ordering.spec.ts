import { FakeKeptBasket } from '../basket/fake.kept-basket';
import { KeptBasket } from '../basket/kept-basket';
import { onTestFinished, vi } from 'vitest';
import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BrowserLocation } from '../../core/browser-location';
import { FakeBrowserLocation } from '../../core/fake.browser-location';
import { StorefrontHost } from '../../core/storefront-host';
import { provideNgrx } from '../../core/ngrx.providers';
import { CHEZ_MARIE_CGV } from '../cgv/chez-marie-cgv';
import { Editeur, PublishedCustomerStorefront } from '../customer-storefront';
import { UpcomingMarket } from '../markets/upcoming-market';
import { provideStorefront } from '../storefront.providers';
import { OrderingFacade } from './ordering.facade';
import { BasketFacade } from '../basket/basket.facade';
import { provideBasket } from '../basket/basket.providers';
import { provideOrdering } from './ordering.providers';

const belleville = (overrides: Partial<UpcomingMarket> = {}): UpcomingMarket => ({
  marketId: 'belleville',
  date: '2026-06-23',
  weekday: 'TUE',
  marketName: 'Marché de Belleville',
  startTime: '07:00',
  endTime: '14:30',
  town: 'Paris',
  cancelled: false,
  inProgress: true,
  items: [{ itemId: 'item-1', name: 'Bœuf bourguignon', description: '', price: 1300, imageReference: '', allergens: null }],
  soldOutItemIds: [],
  soldOutVariantIds: {},
  ...overrides,
});

const MARIE_DUPONT: Editeur = {
  legalName: 'Marie Dupont',
  address: '12 rue des Lilas, 75011 Paris',
  siret: '73282932000074',
  contactEmail: 'contact@chezmarie.fr',
  phone: '01 23 45 67 89',
  publicationDirector: 'Marie Dupont',
  vatRegime: 'franchise',
  vatNumber: null,
  company: null,
  mediator: { name: 'CM2C', url: 'https://www.cm2c.net' },
};

const chezMarieAt = (market: UpcomingMarket, editeur: Editeur = MARIE_DUPONT): PublishedCustomerStorefront => ({
  status: 'published',
  editeur,
  name: 'Chez Marie',
  description: '',
  phone: '',
  coverPhoto: null,
  cartePricesVisible: true,
  items: [],
  upcomingMarkets: [market],
});

const isStorefrontFetch = (url: string) => url.endsWith('/api/public/storefront/acme');
const isOrderingRead = (url: string) => url.endsWith('/api/public/storefront/acme/ordering');
const isCheckout = (url: string) => url.endsWith('/api/public/storefront/acme/checkout');

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

describe('Ordering', () => {
  let ordering: OrderingFacade;
  let httpCtrl: HttpTestingController;
  let browserLocation: FakeBrowserLocation;

  function visit(platform = 'browser'): void {
    browserLocation = new FakeBrowserLocation();
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: platform },
        provideNgrx(),
        provideStorefront(),
        provideOrdering(),
        provideBasket(),
        { provide: KeptBasket, useValue: new FakeKeptBasket() },
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: StorefrontHost, useValue: { subdomain: 'acme', origin: 'https://acme.marketmiam.fr' } },
        { provide: BrowserLocation, useValue: browserLocation },
      ],
    });
    ordering = TestBed.inject(OrderingFacade);
    httpCtrl = TestBed.inject(HttpTestingController);
    onTestFinished(() => httpCtrl.verify());
  }

  const checkoutRequest = () => vi.waitFor(() => httpCtrl.expectOne(({ method, url }) => method === 'POST' && isCheckout(url)));

  const storefrontAnswers = (answer: PublishedCustomerStorefront): void => {
    httpCtrl.expectOne(({ url }) => isStorefrontFetch(url)).flush(answer);
  };

  const readyToCheckOut = (): void => {
    visit();
    storefrontAnswers(chezMarieAt(belleville()));
    httpCtrl.expectOne(({ url }) => isOrderingRead(url)).flush({ canTakePayments: true });
    TestBed.inject(BasketFacade).add({ itemId: 'item-1', quantity: 2 });
  };

  it('asks Ordering whether the vendor can take payments once their market is in progress', () => {
    visit();

    storefrontAnswers(chezMarieAt(belleville()));

    httpCtrl.expectOne(({ url }) => isOrderingRead(url)).flush({ canTakePayments: true });
  });

  it.each<[string, UpcomingMarket['pause'], { resumesAt: string | null }]>([
    ['until an instant, read in Paris', { kind: 'timed', until: '2026-06-23T09:20:00.000Z' }, { resumesAt: '11h20' }],
    ['until resumed', { kind: 'until-resumed' }, { resumesAt: null }],
  ])('says the live market’s online orders are paused %s', (_, pause, paused) => {
    visit();
    storefrontAnswers(chezMarieAt(belleville({ pause })));

    httpCtrl.expectOne(({ url }) => isOrderingRead(url)).flush({ canTakePayments: true });

    expect(ordering.paused()).toEqual(paused);
  });

  it('says no pause once the storefront, asked again, answers none', () => {
    visit();
    storefrontAnswers(chezMarieAt(belleville({ pause: { kind: 'timed', until: '2026-06-23T09:20:00.000Z' } })));
    httpCtrl.expectOne(({ url }) => isOrderingRead(url)).flush({ canTakePayments: true });

    document.dispatchEvent(new Event('visibilitychange'));
    storefrontAnswers(chezMarieAt(belleville({ pause: { kind: 'none' } })));

    expect(ordering.paused()).toBeNull();
  });

  it('takes orders once Ordering says the vendor can take payments while their market is in progress', () => {
    visit();
    storefrontAnswers(chezMarieAt(belleville()));

    httpCtrl.expectOne(({ url }) => isOrderingRead(url)).flush({ canTakePayments: true });

    expect(ordering.takingOrders()).toBe(true);
  });

  it('takes no orders from a vendor who names no médiateur, whatever Ordering said', () => {
    visit();
    storefrontAnswers(chezMarieAt(belleville(), { ...MARIE_DUPONT, mediator: null }));

    httpCtrl.expectOne(({ url }) => isOrderingRead(url)).flush({ canTakePayments: true });

    expect(ordering.takingOrders()).toBe(false);
  });

  it('takes no orders once the market is no longer in progress, whatever Ordering said', () => {
    visit();
    storefrontAnswers(chezMarieAt(belleville()));
    httpCtrl.expectOne(({ url }) => isOrderingRead(url)).flush({ canTakePayments: true });

    document.dispatchEvent(new Event('visibilitychange'));
    storefrontAnswers(chezMarieAt(belleville({ inProgress: false })));

    expect(ordering.takingOrders()).toBe(false);
  });

  it('asks nothing before the market is in progress', () => {
    visit();

    storefrontAnswers(chezMarieAt(belleville({ inProgress: false })));

    httpCtrl.expectNone(({ url }) => isOrderingRead(url));
  });

  it('asks nothing while the server renders the page', () => {
    visit('server');

    storefrontAnswers(chezMarieAt(belleville()));

    httpCtrl.expectNone(({ url }) => isOrderingRead(url));
  });

  it('asks once per page view, however often the storefront is refreshed', () => {
    visit();
    storefrontAnswers(chezMarieAt(belleville()));
    httpCtrl.expectOne(({ url }) => isOrderingRead(url)).flush(null, { status: 500, statusText: 'Server Error' });

    document.dispatchEvent(new Event('visibilitychange'));
    storefrontAnswers(chezMarieAt(belleville()));

    httpCtrl.expectNone(({ url }) => isOrderingRead(url));
  });

  it.each([
    ['refuses with 404, as before Ordering is in production', 404, 'Not Found'],
    ['fails', 500, 'Server Error'],
  ])('takes no orders when Ordering %s', (_, status, statusText) => {
    visit();
    storefrontAnswers(chezMarieAt(belleville()));

    httpCtrl.expectOne(({ url }) => isOrderingRead(url)).flush(null, { status, statusText });

    expect(ordering.takingOrders()).toBe(false);
  });

  it("checks out the basket's lines at the featured market", async () => {
    readyToCheckOut();

    ordering.checkOut();

    const checkout = await checkoutRequest();
    expect(checkout.request.body).toEqual(
      expect.objectContaining({ marketId: 'belleville', basket: [{ dishId: 'item-1', quantity: 2 }] }),
    );
  });

  it("checks out a format's line by its variantId", async () => {
    visit();
    const pizza = {
      itemId: 'pizza',
      name: 'Pizza',
      description: '',
      imageReference: '',
      allergens: null,
      variants: [{ id: 'pepperoni-id', name: 'Pepperoni', description: '', price: 1200 }, { id: 'margherita-id', name: 'Margherita', description: '', price: 900 }],
    };
    storefrontAnswers(chezMarieAt(belleville({ items: [pizza] })));
    httpCtrl.expectOne(({ url }) => isOrderingRead(url)).flush({ canTakePayments: true });
    TestBed.inject(BasketFacade).add({ itemId: 'pizza', quantity: 1, variantId: 'pepperoni-id' });

    ordering.checkOut();

    const checkout = await checkoutRequest();
    expect(checkout.request.body).toEqual(expect.objectContaining({ basket: [{ dishId: 'pizza', variantId: 'pepperoni-id', quantity: 1 }] }));
  });

  it('checks out under the name the customer typed', async () => {
    readyToCheckOut();

    ordering.checkOut('Marie');

    const checkout = await checkoutRequest();
    expect(checkout.request.body).toEqual(expect.objectContaining({ customerName: 'Marie' }));
  });

  it('sends the browser to the payment page Ordering answers with', async () => {
    readyToCheckOut();
    ordering.checkOut();

    (await checkoutRequest()).flush({ url: 'https://checkout.stripe.com/c/pay/cs_test_1' });

    expect(browserLocation.assigned()).toEqual(['https://checkout.stripe.com/c/pay/cs_test_1']);
  });

  it('says the order was not sent when the connection is lost', async () => {
    readyToCheckOut();
    ordering.checkOut();

    (await checkoutRequest()).error(new ProgressEvent('error'));

    expect(ordering.unsent()).toBe(true);
  });

  it('says there was no answer when the connection is lost', async () => {
    readyToCheckOut();
    ordering.checkOut();

    (await checkoutRequest()).error(new ProgressEvent('error'));

    expect(ordering.unsentBecause()).toBe('no-answer');
  });

  it('says payments are unavailable when the api answers that they cannot be reached', async () => {
    readyToCheckOut();
    ordering.checkOut();

    (await checkoutRequest()).flush(null, { status: 503, statusText: 'Service Unavailable' });

    expect(ordering.unsentBecause()).toBe('payments-unavailable');
  });

  it('says the server is at fault when the api answers with an error of its own', async () => {
    readyToCheckOut();
    ordering.checkOut();

    (await checkoutRequest()).flush(null, { status: 500, statusText: 'Internal Server Error' });

    expect(ordering.unsentBecause()).toBe('server-fault');
  });

  it('no longer says the order was not sent once Commander is pressed again', async () => {
    readyToCheckOut();
    ordering.checkOut();
    (await checkoutRequest()).error(new ProgressEvent('error'));

    ordering.checkOut();

    expect(ordering.unsent()).toBe(false);
    (await checkoutRequest()).flush({ url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
  });

  it('says why Ordering refused the order', async () => {
    readyToCheckOut();
    ordering.checkOut();

    (await checkoutRequest()).flush({ refused: 'sold-out' }, { status: 409, statusText: 'Conflict' });

    expect(ordering.refused()).toBe('sold-out');
    httpCtrl.expectOne(({ url }) => isStorefrontFetch(url)).flush(chezMarieAt(belleville()));
  });

  it('fetches the storefront again when Ordering refuses the order', async () => {
    readyToCheckOut();
    ordering.checkOut();

    (await checkoutRequest()).flush({ refused: 'sold-out' }, { status: 409, statusText: 'Conflict' });

    httpCtrl.expectOne(({ url }) => isStorefrontFetch(url)).flush(chezMarieAt(belleville({ soldOutItemIds: ['item-1'] })));
  });

  it('learns the pause from the storefront, fetched again once Ordering refuses the order as paused', async () => {
    readyToCheckOut();
    ordering.checkOut();

    (await checkoutRequest()).flush({ refused: 'paused' }, { status: 409, statusText: 'Conflict' });
    httpCtrl.expectOne(({ url }) => isStorefrontFetch(url)).flush(chezMarieAt(belleville({ pause: { kind: 'timed', until: '2026-06-23T09:20:00.000Z' } })));

    expect(ordering.paused()).toEqual({ resumesAt: '11h20' });
  });

  it('accepts the CGV by the SHA-256 of their text as written', async () => {
    readyToCheckOut();

    ordering.checkOut();

    const checkout = await checkoutRequest();
    expect(checkout.request.body.acceptedTermsOfSale).toBe(await sha256(CHEZ_MARIE_CGV));
  });
});
