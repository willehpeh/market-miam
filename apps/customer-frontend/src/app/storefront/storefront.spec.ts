import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { StorefrontHost } from '../core/storefront-host';
import { provideNgrx } from '../core/ngrx.providers';
import { CustomerStorefront, PublishedCustomerStorefront } from './customer-storefront';
import { UpcomingMarket } from './markets/upcoming-market';
import { StorefrontFacade } from './storefront.facade';
import { provideStorefront } from './storefront.providers';
import { toViewModel } from './storefront-view-model';

const day = (overrides: Partial<UpcomingMarket> = {}): UpcomingMarket => ({
  date: '2026-08-15',
  weekday: 'SAT',
  marketName: 'Marché de la Croix-Rousse',
  startTime: '08:00',
  endTime: '13:00',
  postalCode: '69004',
  town: 'Lyon',
  cancelled: false,
  inProgress: true,
  items: [{ itemId: 'item-1', name: 'Bœuf bourguignon', description: '', price: 1300, imageReference: '', allergens: null }],
  soldOutItemIds: [],
  ...overrides,
});

const dto = (...upcomingMarkets: UpcomingMarket[]): PublishedCustomerStorefront => ({
  status: 'published',
  editeur: null,
  name: 'Acme Bakery',
  description: '',
  phone: '',
  coverPhoto: null,
  cartePricesVisible: true,
  items: [],
  upcomingMarkets,
});

const isFetch = (url: string) => url.endsWith('/api/public/storefront/acme');

describe('Storefront', () => {
  let storefront: StorefrontFacade;
  let httpCtrl: HttpTestingController;

  function open(subdomain: string | null = 'acme', platform = 'browser'): void {
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: platform },
        provideNgrx(),
        provideStorefront(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: StorefrontHost, useValue: { subdomain, origin: 'https://acme.marketmiam.fr' } },
      ],
    });
    storefront = TestBed.inject(StorefrontFacade);
    httpCtrl = TestBed.inject(HttpTestingController);
  }

  const holding = (answer: CustomerStorefront): void => {
    open();
    storefront.load();
    httpCtrl.expectOne(({ url }) => isFetch(url)).flush(answer);
  };

  const becomeVisible = (): void => {
    document.dispatchEvent(new Event('visibilitychange'));
  };

  const sitsStillOver = (answer: CustomerStorefront): void => {
    holding(answer);

    becomeVisible();

    httpCtrl.expectNone(({ url }) => isFetch(url));
  };

  afterEach(() => {
    httpCtrl.verify();
  });

  it('asks for the storefront named by the host', () => {
    open();

    storefront.load();

    httpCtrl.expectOne(({ url }) => isFetch(url)).flush(dto(day()));
    expect(storefront.view()?.status).toBe('published');
  });

  it('asks for nothing when the host names no vendor', () => {
    open(null);

    storefront.load();

    httpCtrl.expectNone(() => true);
    expect(storefront.view()).toBeNull();
  });

  it('asks once for the storefront, however many pages ask for it', () => {
    open();

    storefront.load();
    storefront.load();
    httpCtrl.expectOne(({ url }) => isFetch(url)).flush(dto(day()));
    storefront.load();

    httpCtrl.expectNone(({ url }) => isFetch(url));
  });

  it('re-asks when the tab becomes visible while live', () => {
    holding(dto(day()));

    becomeVisible();

    httpCtrl.expectOne(({ url }) => isFetch(url)).flush(dto(day({ soldOutItemIds: ['item-1'] })));
    const refreshed = storefront.view();
    expect(refreshed?.status === 'published' && refreshed.upcomingMarkets[0].items[0].soldOut).toBe(true);
  });

  describe('every minute', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('re-asks while live', () => {
      holding(dto(day()));

      vi.advanceTimersByTime(60_000);

      httpCtrl.expectOne(({ url }) => isFetch(url)).flush(dto(day()));
    });

    it('never re-asks on the server, where a timer would hold the render open', () => {
      open('acme', 'server');
      storefront.load();
      httpCtrl.expectOne(({ url }) => isFetch(url)).flush(dto(day()));

      vi.advanceTimersByTime(60_000);
      becomeVisible();

      httpCtrl.expectNone(({ url }) => isFetch(url));
    });
  });

  it('sits still before the market starts', () => sitsStillOver(dto(day({ inProgress: false }))));

  it('sits still over an empty menu', () => sitsStillOver(dto(day({ items: [] }))));

  it('sits still while only a later market is live', () =>
    sitsStillOver(dto(day({ inProgress: false, items: [] }), day())));

  it('sits still with no market days at all', () => sitsStillOver(dto()));

  it('sits still for a storefront that is not published', () =>
    sitsStillOver({ status: 'coming-soon', name: 'Acme Bakery' }));

  it('keeps the last view when a re-ask fails', () => {
    holding(dto(day()));

    becomeVisible();
    httpCtrl.expectOne(({ url }) => isFetch(url)).flush(null, { status: 500, statusText: 'Server Error' });

    expect(storefront.view()).toEqual(toViewModel(dto(day())));
  });

  it('stays quiet while the tab is hidden', () => {
    holding(dto(day()));
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });

    becomeVisible();

    httpCtrl.expectNone(({ url }) => isFetch(url));
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  });
});
