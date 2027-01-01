import { FakeKeptBasket } from './storefront/basket/fake.kept-basket';
import { KeptBasket } from './storefront/basket/kept-basket';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { HttpBackend, HttpEvent, HttpRequest, HttpResponse, provideHttpClient } from '@angular/common/http';
import { Meta, Title } from '@angular/platform-browser';
import { Observable, of } from 'rxjs';
import { fireEvent, screen } from '@testing-library/angular';
import { appRoutes } from './app.routes';
import { StorefrontHost } from './core/storefront-host';
import { provideNgrx } from './core/ngrx.providers';
import { provideStorefront } from './storefront/storefront.providers';
import { provideOrdering } from './storefront/ordering/ordering.providers';
import { provideOrder } from './storefront/order/order.providers';
import { provideBasket } from './storefront/basket/basket.providers';
import { BasketFacade } from './storefront/basket/basket.facade';
import { CustomerStorefront, Editeur } from './storefront/customer-storefront';

const ORIGIN = 'https://acme.marketmiam.fr';

const ACME: CustomerStorefront = {
  status: 'published',
  editeur: null,
  name: 'Acme Bakery',
  description: 'Fresh bread daily',
  phone: '0102030405',
  coverPhoto: '',
  cartePricesVisible: true,
  items: [
    { itemId: 'item-1', name: 'Bœuf bourguignon', description: 'Mijoté 7 heures', price: 1300, imageReference: '', allergens: null },
    { itemId: 'item-2', name: 'Tarte tatin', description: 'Aux pommes', price: 600, imageReference: '', allergens: null },
  ],
  upcomingMarkets: [
    { marketId: 'saint-antoine', date: '2026-06-18', weekday: 'THU', marketName: 'Marché Saint-Antoine', startTime: '08:00', endTime: '13:30', street: 'Quai Saint-Antoine', town: 'Lyon', cancelled: false, inProgress: false, items: [], soldOutItemIds: [], soldOutVariantIds: {} },
  ],
};

const ACME_LIVE: CustomerStorefront = {
  ...ACME,
  upcomingMarkets: [{ ...ACME.upcomingMarkets[0], inProgress: true, items: [ACME.items[0]] }],
};

const ACME_EDITEUR: Editeur = {
  legalName: 'Acme SARL',
  address: '1 quai Saint-Antoine, 69002 Lyon',
  siret: '73282932000074',
  contactEmail: 'contact@acme.fr',
  phone: '0102030405',
  publicationDirector: 'Marie Dupont',
  vatRegime: 'assujetti',
  vatNumber: 'FR44732829320',
  company: null,
  mediator: null,
};

// Answering from the backend rather than from HttpTestingController: the app asks for the
// storefront as it starts and the pages render as the harness navigates, so the api answers
// whatever it holds, as the real one does.
class FakeApi implements HttpBackend {
  readonly fetched: string[] = [];
  body: CustomerStorefront = ACME;

  handle(request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
    this.fetched.push(request.url);
    return of(new HttpResponse({ body: this.answerTo(request.url) }));
  }

  private answerTo(url: string): unknown {
    if (url.endsWith('/ordering')) {
      return { canTakePayments: true };
    }
    if (url.includes('/orders/')) {
      return { state: 'awaiting-answer', answerBy: '2026-06-18T10:52:00.000Z', minutesToAnswer: 7, lines: [], total: 0 };
    }
    return this.body;
  }
}

describe('storefront routes', () => {
  const api = new FakeApi();
  let harness: RouterTestingHarness;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(appRoutes, withComponentInputBinding()),
        provideNgrx(),
        provideStorefront(),
        provideOrdering(),
        provideOrder(),
        provideBasket(),
        { provide: KeptBasket, useValue: new FakeKeptBasket() },
        provideHttpClient(),
        { provide: HttpBackend, useValue: api },
        // The vendor is named by the address the browser was pointed at, which a router
        // harness does not move.
        { provide: StorefrontHost, useValue: { subdomain: 'acme', origin: ORIGIN } },
      ],
    });
    api.fetched.length = 0;
  });

  async function start(body: CustomerStorefront = ACME): Promise<void> {
    api.body = body;
    // One jsdom document serves the whole file, so a title or a robots tag set by an earlier
    // test outlives it.
    TestBed.inject(Title).setTitle('');
    TestBed.inject(Meta).removeTag('name="robots"');
    harness = await RouterTestingHarness.create();
  }

  async function navigateTo(url: string): Promise<HTMLElement> {
    await harness.navigateByUrl(url);
    harness.detectChanges();
    return harness.routeNativeElement as HTMLElement;
  }

  async function follow(link: HTMLElement): Promise<void> {
    fireEvent.click(link);
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  const metaContent = (selector: string): string | null =>
    TestBed.inject(Meta).getTag(selector)?.content ?? null;
  const canonical = (): string | null =>
    document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.getAttribute('href') ?? null;

  it('shows the vendor\'s next market at the storefront\'s own address', async () => {
    await start();
    await navigateTo('/');

    expect(screen.getByRole('status', { name: 'État du stand' })).toHaveTextContent('Marché Saint-Antoine');
  });

  it.each(['/', '/carte'])('links %s to the mentions légales once the vendor has provided them', async (url) => {
    await start({ ...ACME, editeur: ACME_EDITEUR });
    const page = await navigateTo(url);

    expect(page.querySelector('a[href="/mentions-legales"]')).not.toBeNull();
  });

  it.each(['/', '/carte'])('offers %s no link to mentions légales the vendor has not provided', async (url) => {
    await start();
    const page = await navigateTo(url);

    expect(page.querySelector('a[href="/mentions-legales"]')).toBeNull();
  });

  // The carte is the page a search engine is most likely to land on, so it carries the
  // vendor's card too.
  const PAGES = ['/', '/carte', '/panier', '/comment-ca-marche', '/mentions-legales', '/conditions-generales-de-vente', '/confidentialite', '/commande/saint-antoine/2026-06-18/order-1'];

  async function startWithABasket(): Promise<void> {
    await start(ACME_LIVE);
    await navigateTo('/');
    TestBed.inject(BasketFacade).add({ itemId: 'item-1', quantity: 1 });
  }

  it('gives each of the eight pages of a stall a title of its own, naming the stall', async () => {
    await startWithABasket();
    const titles: string[] = [];

    for (const page of PAGES) {
      await navigateTo(page);
      titles.push(TestBed.inject(Title).getTitle());
    }

    expect(new Set(titles).size).toBe(PAGES.length);
    expect(titles.filter((title) => title.includes('Acme Bakery'))).toHaveLength(PAGES.length);
  });

  it('keeps the stall’s name alone as the title of the card a shared link shows, on every page', async () => {
    await startWithABasket();
    const cardTitles: (string | null)[] = [];

    for (const page of PAGES) {
      await navigateTo(page);
      cardTitles.push(metaContent('property="og:title"'), metaContent('name="twitter:title"'));
    }

    expect(new Set(cardTitles)).toEqual(new Set(['Acme Bakery']));
  });

  it('opens a page to search engines again when the visitor reaches it from one kept out, without a reload', async () => {
    await start();
    await navigateTo('/mentions-legales');
    const keptOut = metaContent('name="robots"');

    await navigateTo('/carte');

    expect(keptOut).toBe('noindex');
    expect(metaContent('name="robots"')).toBeNull();
  });

  it('titles a storefront coming soon with its name', async () => {
    await start({ status: 'coming-soon', name: 'Acme Bakery' });
    await navigateTo('/');

    expect(TestBed.inject(Title).getTitle()).toBe('Acme Bakery');
  });

  it('keeps a storefront coming soon out of search engines', async () => {
    await start({ status: 'coming-soon', name: 'Acme Bakery' });
    await navigateTo('/');

    expect(metaContent('name="robots"')).toBe('noindex');
  });

  it.each(['/panier', '/commande/saint-antoine/2026-06-18/order-1'])('keeps %s out of search engines', async (url) => {
    await start();
    await navigateTo(url);

    expect(metaContent('name="robots"')).toBe('noindex');
  });

  // Same card, but not the same address: two pages advertising one og:url compete for the
  // same entry, and a link shared from the carte resolves to the home page.
  it.each(['/mentions-legales', '/conditions-generales-de-vente'])('keeps the legal page %s out of search engines', async (url) => {
    await start();
    await navigateTo(url);

    expect(metaContent('name="robots"')).toBe('noindex');
  });

  it("shows the vendor's privacy policy at /confidentialite, kept out of search engines", async () => {
    await start({ ...ACME, editeur: ACME_EDITEUR });
    const page = await navigateTo('/confidentialite');

    expect(page.querySelector('article')).toHaveTextContent('Acme SARL');
    expect(metaContent('name="robots"')).toBe('noindex');
  });

  it('says its share previews are in French', async () => {
    await start();
    await navigateTo('/');

    expect(metaContent('property="og:locale"')).toBe('fr_FR');
  });

  it('gives each page its own canonical address', async () => {
    await start({ ...ACME, editeur: ACME_EDITEUR });
    await navigateTo('/');
    expect(metaContent('property="og:url"')).toBe(ORIGIN);

    await navigateTo('/carte');
    expect(metaContent('property="og:url"')).toBe(`${ORIGIN}/carte`);
    expect(canonical()).toBe(`${ORIGIN}/carte`);

    await navigateTo('/mentions-legales');
    expect(canonical()).toBe(`${ORIGIN}/mentions-legales`);
  });

  // Both pages are the same vendor's storefront, held once in the store, so moving between
  // them costs nothing.
  it('serves both pages from a single fetch', async () => {
    await start();
    await navigateTo('/');
    await navigateTo('/carte');

    expect(api.fetched).toEqual(['/api/public/storefront/acme']);
  });

  it('keeps the basket on the way to its sheet, and leads home once the sheet is closed', async () => {
    await start(ACME_LIVE);
    await navigateTo('/');
    TestBed.inject(BasketFacade).add({ itemId: 'item-1', quantity: 2 });
    harness.detectChanges();

    await follow(screen.getByRole('link', { name: /^Panier/ }));
    expect(screen.getByRole('group', { name: 'Bœuf bourguignon' })).toHaveTextContent('26,00 €');

    screen.getByRole('button', { name: 'Fermer' }).click();
    await new Promise((closed) => setTimeout(closed));
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/');
  });

  it('leads home from /panier while the basket is empty, opening no dialog', async () => {
    await start(ACME_LIVE);

    await navigateTo('/panier');
    await harness.fixture.whenStable();

    expect([TestBed.inject(Router).url, screen.queryAllByRole('dialog').length]).toEqual(['/', 0]);
  });

  it('leads home once the last dish is taken out of the basket', async () => {
    await start(ACME_LIVE);
    await navigateTo('/');
    TestBed.inject(BasketFacade).add({ itemId: 'item-1', quantity: 1 });
    await navigateTo('/panier');

    screen.getByRole('button', { name: 'Retirer du panier' }).click();
    await new Promise((closed) => setTimeout(closed));
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/');
  });

  it('leads from the basket to the page explaining how ordering works, kept out of search engines', async () => {
    await start(ACME_LIVE);
    await navigateTo('/');
    TestBed.inject(BasketFacade).add({ itemId: 'item-1', quantity: 1 });
    await navigateTo('/panier');

    await follow(screen.getByRole('link', { name: /^Comment ça marche/ }));

    expect(TestBed.inject(Router).url).toBe('/comment-ca-marche');
    expect(screen.queryAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(metaContent('name="robots"')).toBe('noindex');
  });

  it('leads from the explanation to the stall’s CGV, and back to the storefront', async () => {
    await start(ACME_LIVE);

    await navigateTo('/comment-ca-marche');

    expect(screen.getByRole('link', { name: 'conditions générales de vente' })).toHaveAttribute('href', '/conditions-generales-de-vente');
    expect(screen.getByRole('link', { name: 'Acme Bakery' })).toHaveAttribute('href', '/');
  });

  it('opens the CGV from the basket', async () => {
    await start(ACME_LIVE);
    await navigateTo('/');
    TestBed.inject(BasketFacade).add({ itemId: 'item-1', quantity: 1 });
    await navigateTo('/panier');

    await follow(screen.getByRole('link', { name: 'conditions générales de vente' }));

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Conditions générales de vente');
  });

  it('opens the basket as a dialog over the home at /panier', async () => {
    await start(ACME_LIVE);
    await navigateTo('/');
    TestBed.inject(BasketFacade).add({ itemId: 'item-1', quantity: 2 });

    await navigateTo('/panier');

    expect(screen.queryAllByRole('list', { name: 'Au menu' })).toHaveLength(1);
    expect(screen.queryAllByRole('dialog')).toHaveLength(1);
  });

  it('leads a customer whose card is held from their order page back to the storefront', async () => {
    await start(ACME_LIVE);
    await navigateTo('/commande/saint-antoine/2026-06-18/order-1');

    expect(screen.getByRole('link', { name: 'Acme Bakery' })).toHaveAttribute('href', '/');
  });

  it('empties the basket once its card is held, without saying the market has ended', async () => {
    await start(ACME_LIVE);
    await navigateTo('/');
    TestBed.inject(BasketFacade).add({ itemId: 'item-1', quantity: 2 });

    await navigateTo('/commande/saint-antoine/2026-06-18/order-1');
    await navigateTo('/');

    expect(screen.queryByRole('link', { name: /^Panier/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps room for the basket link below the footer, so the footer never stays under it', async () => {
    await start(ACME_LIVE);
    await navigateTo('/');
    TestBed.inject(BasketFacade).add({ itemId: 'item-1', quantity: 1 });
    await navigateTo('/carte');

    const room = screen.getByRole('link', { name: /^Panier/ }).parentElement as HTMLElement;
    expect(screen.getByText(/Vitrine mijotée par/).compareDocumentPosition(room) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(room).toHaveClass('h-24');
  });
});
