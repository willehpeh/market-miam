import { onTestFinished } from 'vitest';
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
  marketId: 'saint-antoine',
  date: '2026-08-15',
  weekday: 'SAT',
  marketName: 'Marché de la Croix-Rousse',
  startTime: '08:00',
  endTime: '13:00',
  town: 'Lyon',
  cancelled: false,
  inProgress: true,
  items: [{ itemId: 'item-1', name: 'Bœuf bourguignon', description: '', price: 1300, imageReference: '', allergens: null }],
  soldOutItemIds: [],
  soldOutVariantIds: {},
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

const isStorefrontFetch = (url: string) => url.endsWith('/api/public/storefront/acme');

describe('Storefront', () => {
  let storefront: StorefrontFacade;
  let httpCtrl: HttpTestingController;

  function visit(subdomain: string | null = 'acme', platform = 'browser'): void {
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
    onTestFinished(() => httpCtrl.verify());
  }

  const answer = (body: CustomerStorefront | object): void => {
    httpCtrl.expectOne(({ url }) => isStorefrontFetch(url)).flush(body);
  };

  const fail = (): void => {
    httpCtrl.expectOne(({ url }) => isStorefrontFetch(url)).flush(null, { status: 500, statusText: 'Server Error' });
  };

  const visitAnswered = (storefrontAnswer: CustomerStorefront, platform = 'browser'): void => {
    visit('acme', platform);
    answer(storefrontAnswer);
  };

  const becomeVisible = (): void => {
    document.dispatchEvent(new Event('visibilitychange'));
  };

  const hideTab = (): void => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
  };

  const sitsStillOver = (storefrontAnswer: CustomerStorefront): void => {
    visitAnswered(storefrontAnswer);

    becomeVisible();

    httpCtrl.expectNone(({ url }) => isStorefrontFetch(url));
  };

  afterEach(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  });

  it('asks, as the app starts, for the storefront named by the host', () => {
    visit();

    answer(dto(day()));
    expect(storefront.view()?.status).toBe('published');
  });

  it('awaits the storefront named by the host until its answer comes', () => {
    visit();
    expect(storefront.awaited()).toBe(true);

    answer(dto(day()));

    expect(storefront.awaited()).toBe(false);
  });

  it('awaits no longer a storefront whose answer failed', () => {
    visit();

    fail();

    expect(storefront.awaited()).toBe(false);
  });

  it('asks for nothing when the host names no vendor', () => {
    visit(null);

    httpCtrl.expectNone(() => true);
    expect(storefront.view()).toBeNull();
    expect(storefront.awaited()).toBe(false);
  });

  it('re-asks when the tab becomes visible while live', () => {
    visitAnswered(dto(day()));

    becomeVisible();

    answer(dto(day({ soldOutItemIds: ['item-1'] })));
    const refreshed = storefront.view();
    expect(refreshed?.status === 'published' && refreshed.upcomingMarkets[0].items[0].soldOut).toBe(true);
  });

  it('stops re-asking once a re-ask finds the market over', () => {
    visitAnswered(dto(day()));
    becomeVisible();
    answer(dto(day({ inProgress: false })));

    becomeVisible();

    httpCtrl.expectNone(({ url }) => isStorefrontFetch(url));
  });

  it('keeps re-asking after a re-ask fails', () => {
    visitAnswered(dto(day()));
    becomeVisible();
    fail();

    becomeVisible();

    answer(dto(day()));
  });

  describe('every minute', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('re-asks while live', () => {
      visitAnswered(dto(day()));

      vi.advanceTimersByTime(60_000);

      answer(dto(day()));
    });

    it('re-asks once a minute, however many answers came before', () => {
      visitAnswered(dto(day()));
      vi.advanceTimersByTime(60_000);
      answer(dto(day()));

      vi.advanceTimersByTime(60_000);

      answer(dto(day()));
    });

    it('stays quiet while the tab is hidden', () => {
      visitAnswered(dto(day()));
      hideTab();

      vi.advanceTimersByTime(60_000);

      httpCtrl.expectNone(({ url }) => isStorefrontFetch(url));
    });

    it.each<[string, () => void]>([
      ['a minute passing', () => vi.advanceTimersByTime(60_000)],
      ['the tab becoming visible', becomeVisible],
    ])('never re-asks on the server, which has no tab to keep fresh, on %s', (_, wake) => {
      visitAnswered(dto(day()), 'server');

      wake();

      httpCtrl.expectNone(({ url }) => isStorefrontFetch(url));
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
    visitAnswered(dto(day()));

    becomeVisible();
    fail();

    expect(storefront.view()).toEqual(toViewModel(dto(day())));
  });

  it('keeps the last view when a re-ask answers something it cannot read', () => {
    visitAnswered(dto(day()));

    becomeVisible();
    answer({ status: 'published' });

    expect(storefront.view()).toEqual(toViewModel(dto(day())));
  });

  it('stays quiet while the tab is hidden', () => {
    visitAnswered(dto(day()));
    hideTab();

    becomeVisible();

    httpCtrl.expectNone(({ url }) => isStorefrontFetch(url));
  });
});
