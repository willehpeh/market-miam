import { signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { StorefrontHost } from '../../core/storefront-host';
import { StorefrontFeed } from '../storefront-feed';
import { MarketViewModel, StorefrontViewModel } from '../storefront-view-model';
import { StorefrontOrdering } from './storefront-ordering';

const BELLEVILLE: MarketViewModel = {
  date: '2026-06-23',
  weekday: 'MAR',
  day: '23',
  month: 'JUIN',
  marketName: 'Marché de Belleville',
  hours: '7 h – 14 h 30',
  address: 'Boulevard de Belleville, Paris',
  cancelled: false,
  inProgress: true,
  items: [{ itemId: 'item-1', name: 'Bœuf bourguignon', description: '', allergens: '', photo: null, priceLabel: '13,00 €' }],
};

const storefrontWith = (market: MarketViewModel): StorefrontViewModel => ({
  status: 'published',
  name: 'Chez Marie',
  description: '',
  phone: '',
  coverReference: null,
  socialImageUrl: null,
  items: [],
  upcomingMarkets: [market],
  editeur: null,
  vatExempt: true,
});

const isOrderingRead = (url: string) => url.endsWith('/api/public/storefront/acme/ordering');

describe('StorefrontOrdering', () => {
  let view: WritableSignal<StorefrontViewModel | null>;
  let ordering: StorefrontOrdering;
  let httpCtrl: HttpTestingController;

  const settled = async (): Promise<void> => {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  };

  beforeEach(() => {
    view = signal<StorefrontViewModel | null>(null);
    TestBed.configureTestingModule({
      providers: [
        StorefrontOrdering,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: StorefrontFeed, useValue: { view } },
        { provide: StorefrontHost, useValue: { subdomain: 'acme', origin: 'https://acme.marketmiam.fr' } },
      ],
    });
    ordering = TestBed.inject(StorefrontOrdering);
    httpCtrl = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpCtrl.verify();
  });

  it('asks Ordering whether the vendor can take payments once their market is in progress', () => {
    view.set(storefrontWith(BELLEVILLE));
    TestBed.tick();

    httpCtrl.expectOne(({ url }) => isOrderingRead(url)).flush({ canTakePayments: true });
  });

  it('says the vendor can take payments when Ordering answers so', async () => {
    view.set(storefrontWith(BELLEVILLE));
    TestBed.tick();
    httpCtrl.expectOne(({ url }) => isOrderingRead(url)).flush({ canTakePayments: true });

    await settled();

    expect(ordering.canTakePayments()).toBe(true);
  });
});
