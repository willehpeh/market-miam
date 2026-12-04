import { onTestFinished } from 'vitest';
import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BrowserLocation } from '../../core/browser-location';
import { FakeBrowserLocation } from '../../core/fake.browser-location';
import { StorefrontHost } from '../../core/storefront-host';
import { provideNgrx } from '../../core/ngrx.providers';
import { PublishedCustomerStorefront } from '../customer-storefront';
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
  postalCode: '75011',
  town: 'Paris',
  cancelled: false,
  inProgress: true,
  items: [{ itemId: 'item-1', name: 'Bœuf bourguignon', description: '', price: 1300, imageReference: '', allergens: null }],
  soldOutItemIds: [],
  ...overrides,
});

const chezMarieAt = (market: UpcomingMarket): PublishedCustomerStorefront => ({
  status: 'published',
  editeur: null,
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

  const storefrontAnswers = (answer: PublishedCustomerStorefront): void => {
    httpCtrl.expectOne(({ url }) => isStorefrontFetch(url)).flush(answer);
  };

  it('asks Ordering whether the vendor can take payments once their market is in progress', () => {
    visit();

    storefrontAnswers(chezMarieAt(belleville()));

    httpCtrl.expectOne(({ url }) => isOrderingRead(url)).flush({ canTakePayments: true });
  });

  it('takes orders once Ordering says the vendor can take payments while their market is in progress', () => {
    visit();
    storefrontAnswers(chezMarieAt(belleville()));

    httpCtrl.expectOne(({ url }) => isOrderingRead(url)).flush({ canTakePayments: true });

    expect(ordering.takingOrders()).toBe(true);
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

  it("checks out the basket's lines at the featured market", () => {
    visit();
    storefrontAnswers(chezMarieAt(belleville()));
    httpCtrl.expectOne(({ url }) => isOrderingRead(url)).flush({ canTakePayments: true });
    TestBed.inject(BasketFacade).add({ itemId: 'item-1', quantity: 2 });

    ordering.checkOut();

    const checkout = httpCtrl.expectOne(({ method, url }) => method === 'POST' && isCheckout(url));
    expect(checkout.request.body).toEqual(
      expect.objectContaining({ marketId: 'belleville', basket: [{ dishId: 'item-1', quantity: 2 }] }),
    );
  });

  it('sends the browser to the payment page Ordering answers with', () => {
    visit();
    storefrontAnswers(chezMarieAt(belleville()));
    httpCtrl.expectOne(({ url }) => isOrderingRead(url)).flush({ canTakePayments: true });
    TestBed.inject(BasketFacade).add({ itemId: 'item-1', quantity: 2 });
    ordering.checkOut();

    httpCtrl.expectOne(({ method, url }) => method === 'POST' && isCheckout(url)).flush({ url: 'https://checkout.stripe.com/c/pay/cs_test_1' });

    expect(browserLocation.assigned()).toEqual(['https://checkout.stripe.com/c/pay/cs_test_1']);
  });
});
