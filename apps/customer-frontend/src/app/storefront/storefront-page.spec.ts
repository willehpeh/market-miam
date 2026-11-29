import { provideCloudinaryLoader } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { StorefrontPage } from './storefront-page';
import { FakeStorefrontFacade } from './fake.storefront.facade';
import { StorefrontFacade } from './storefront.facade';
import { OrderingFacade } from './ordering/ordering.facade';
import { StubOrderingFacade } from './ordering/stub.ordering.facade';
import { StorefrontViewModel } from './storefront-view-model';

const ACME: StorefrontViewModel = {
  status: 'published',
  editeur: null,
  vatExempt: false,
  name: 'Acme Bakery',
  description: 'Fresh bread daily',
  phone: '0102030405',
  coverReference: null,
  socialImageUrl: null,
  items: [
    {
      itemId: 'item-1',
      name: 'Bœuf bourguignon',
      description: 'Mijoté 7 heures',
      allergens: '',
      photo: {
        src: 'https://cdn.test/photo/item-1',
        srcset: 'https://cdn.test/photo/item-1 800w, https://cdn.test/photo/item-1-big 1600w',
      },
    },
    {
      itemId: 'item-2',
      name: 'Tarte tatin',
      description: 'Aux pommes',
      allergens: '',
      photo: null,
    },
  ],
  upcomingMarkets: [
    { date: '2026-06-18', weekday: 'JEU', day: '18', month: 'JUIN', marketName: 'Marché Saint-Antoine', hours: '8h – 13h30', address: 'Quai Saint-Antoine, Lyon', cancelled: false, inProgress: false, items: [] },
    { date: '2026-06-23', weekday: 'MAR', day: '23', month: 'JUIN', marketName: 'Marché de la Croix-Rousse', hours: '8h – 13h', address: 'Lyon', cancelled: true, inProgress: false, items: [] },
  ],
};

describe('StorefrontPage', () => {
  // The page renders whatever the store holds; how the store comes by it is its own spec.
  let storefront: FakeStorefrontFacade;
  let ordering: StubOrderingFacade;

  beforeEach(() => {
    storefront = new FakeStorefrontFacade();
    ordering = new StubOrderingFacade();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: StorefrontFacade, useValue: storefront },
        { provide: OrderingFacade, useFactory: () => ordering },
        provideCloudinaryLoader('https://res.cloudinary.com/test-cloud'),
      ],
    });
  });

  it('renders the vendor name, description and phone for a published storefront', () => {
    storefront.holding(ACME);
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Acme Bakery');
    expect(text).toContain('Fresh bread daily');
    expect(text).toContain('0102030405');
  });

  // jsdom lays nothing out, so the class is the only observable trace of the behaviour.
  it('keeps the paragraph breaks a vendor typed into their description', () => {
    storefront.holding({
      ...ACME,
      description: 'Pains au levain, farine bio.\n\nCuisson au feu de bois.',
    });
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    const paragraphs = Array.from(fixture.nativeElement.querySelectorAll('p')) as HTMLParagraphElement[];
    const description = paragraphs.find((p) => p.textContent?.includes('Pains au levain'));
    expect(description?.textContent).toContain('\n\n');
    expect(description?.className).toContain('whitespace-pre-line');
  });

  // Sold-out greys in place, as text (decisions 7, 20): no re-sorting under a reader's
  // thumb, never colour alone, and the row stays tappable.
  it('greys a sold-out dish in place, saying so in text', () => {
    storefront.holding({
      ...ACME,
      upcomingMarkets: [{
        ...ACME.upcomingMarkets[0],
        inProgress: true,
        items: [{ ...ACME.items[0], soldOut: true }, { ...ACME.items[1], soldOut: false }],
      }],
    });
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    const menu = fixture.nativeElement.querySelector('[data-menu]') as HTMLElement;
    expect(menu.textContent).toContain('Épuisé');
    const rows = Array.from(menu.querySelectorAll('button[data-item]')) as HTMLButtonElement[];
    expect(rows.map(row => row.dataset['item'])).toEqual(['item-1', 'item-2']);
    expect(rows[0].disabled).toBe(false);
  });

  // Scoped to the list, not the section (decision 20): anything wider re-announces the
  // labels around the rows the refresh greys.
  it('keeps the featured menu a polite live region', () => {
    storefront.holding({
      ...ACME,
      upcomingMarkets: [{ ...ACME.upcomingMarkets[0], items: [ACME.items[0]] }],
    });
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    const menu = fixture.nativeElement.querySelector('[data-menu]') as HTMLElement;
    expect(menu.getAttribute('aria-live')).toBe('polite');
  });

  it('credits Market Miam in the footer with a link to the homepage', () => {
    storefront.holding(ACME);
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    const footer = fixture.nativeElement.querySelector('footer') as HTMLElement;
    expect(footer.textContent).toContain('Vitrine mijotée par');
    const link = footer.querySelector('a[href="https://marketmiam.fr"]') as HTMLAnchorElement;
    expect(link.textContent?.trim()).toBe('Market Miam');
  });

  // The carte is a page of its own: this one is "should I go", the carte is "what can they
  // make". Listing both left the page repeating every item it had already shown.
  it('points to the carte instead of listing it', () => {
    storefront.holding(ACME);
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    const link = fixture.nativeElement.querySelector('a[href="/carte"]') as HTMLAnchorElement;
    expect(link.textContent).toContain('Notre carte');
    expect(fixture.nativeElement.querySelectorAll('[data-item]').length).toBe(0);
    expect(fixture.nativeElement.textContent as string).not.toContain('Bœuf bourguignon');
  });

  it('renders the upcoming markets with a date badge and details, flagging cancelled ones', () => {
    storefront.holding(ACME);
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Marchés suivants');
    expect(text).toContain('JEU');
    expect(text).toContain('18');
    expect(text).toContain('JUIN');
    expect(text).toContain('Marché Saint-Antoine');
    expect(text).toContain('8h – 13h30');
    expect(text).toContain('Quai Saint-Antoine, Lyon');
    expect(text).toContain('Marché de la Croix-Rousse');
    expect(text).toContain('Annulé');
  });

  // The day's offering belongs above the way into the carte: it is what a customer can
  // actually buy on the next market day, and the carte is everything the vendor ever makes.
  it('leads with the next market and its menu, above the carte', () => {
    storefront.holding({
      ...ACME,
      upcomingMarkets: [
        { ...ACME.upcomingMarkets[0], items: [ACME.items[0]] },
        ACME.upcomingMarkets[1],
      ],
    });
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Prochain marché');
    expect(text.indexOf('Prochain marché')).toBeLessThan(text.indexOf('Notre carte'));
  });

  it('lists each market day\'s menu inside its own card', () => {
    storefront.holding({
      ...ACME,
      upcomingMarkets: [ACME.upcomingMarkets[0], { ...ACME.upcomingMarkets[1], items: [ACME.items[1]] }],
    });
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    const cards = fixture.nativeElement.querySelectorAll('app-market-card');
    expect(cards.length).toBe(2);
    expect((cards[1].textContent as string)).toContain('Tarte tatin');
    expect((cards[1].textContent as string)).not.toContain('€');
  });

  // The card draws no room for a price it was not given. Which menus carry one is the view
  // model's rule — only the featured market's — and this is the half that has to hold
  // whatever that rule becomes.
  it('draws no price on a menu it was given none for', () => {
    storefront.holding({
      ...ACME,
      upcomingMarkets: [{ ...ACME.upcomingMarkets[0], items: [ACME.items[1]] }],
    });
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    const card = fixture.nativeElement.querySelector('app-market-card') as HTMLElement;
    expect(card.textContent).toContain('Tarte tatin');
    expect(card.textContent).not.toContain('€');
  });

  it('quotes the price it is given on the featured market', () => {
    storefront.holding({
      ...ACME,
      upcomingMarkets: [
        { ...ACME.upcomingMarkets[0], items: [{ ...ACME.items[1], priceLabel: '7,50 €' }] },
      ],
    });
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    const card = fixture.nativeElement.querySelector('app-market-card') as HTMLElement;
    expect(card.textContent).toContain('7,50 €');
  });

  it("says TVA does not apply beside the featured market's prices under the franchise en base", () => {
    storefront.holding({
      ...ACME,
      vatExempt: true,
      upcomingMarkets: [
        { ...ACME.upcomingMarkets[0], items: [{ ...ACME.items[1], priceLabel: '7,50 €' }] },
      ],
    });
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('TVA non applicable, art. 293 B du CGI');
  });

  it('says nothing about TVA where the featured market quotes no price', () => {
    storefront.holding({ ...ACME, vatExempt: true });
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).not.toContain('293 B');
  });

  // The card at the top and the first card of the list were the same market a screen apart —
  // identical down to the pixel on a day with no menu planned. tmp/too-much.png.
  it('lists only the markets after the one it leads with', () => {
    storefront.holding(ACME);
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text.split('Marché Saint-Antoine').length - 1).toBe(1);
    expect(text.indexOf('Marchés suivants')).toBeLessThan(text.indexOf('Marché de la Croix-Rousse'));
  });

  it('says nothing about later markets when the vendor has only the next one', () => {
    storefront.holding({ ...ACME, upcomingMarkets: [ACME.upcomingMarkets[0]] });
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Prochain marché');
    expect(text).not.toContain('Marchés suivants');
  });

  // The day's menu is browsable like the carte, not a price list: same cards, same sheet.
  // Only the featured card goes this far — repeating full cards for every upcoming market
  // would bury the page.
  it('opens the item sheet from an item on the next market\'s menu', () => {
    storefront.holding({
      ...ACME,
      upcomingMarkets: [{ ...ACME.upcomingMarkets[0], items: [ACME.items[0]] }],
    });
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    const menuItem = fixture.nativeElement.querySelector('app-market-card [data-item="item-1"]') as HTMLElement;
    menuItem.click();
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain('Mijoté 7 heures');
  });

  it('offers to add a dish from the live market\'s menu to the basket while the vendor can take payments', () => {
    ordering = new StubOrderingFacade(true);
    storefront.holding({
      ...ACME,
      upcomingMarkets: [
        { ...ACME.upcomingMarkets[0], inProgress: true, items: [{ ...ACME.items[0], priceLabel: '13,00 €' }] },
      ],
    });
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('app-market-card [data-item="item-1"]') as HTMLElement).click();
    fixture.detectChanges();

    const sheet = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    const buttons = Array.from(sheet.querySelectorAll('button')) as HTMLButtonElement[];
    expect(buttons.map((button) => button.textContent?.trim())).toContain('Ajouter au panier · 13,00 €');
  });

  it('keeps the upcoming list to names and prices, without item cards', () => {
    storefront.holding({
      ...ACME,
      upcomingMarkets: [ACME.upcomingMarkets[0], { ...ACME.upcomingMarkets[1], items: [ACME.items[0]] }],
    });
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    const listCards = fixture.nativeElement.querySelectorAll('app-market-card');
    expect(listCards[1].querySelector('[data-item]')).toBeNull();
    expect(listCards[1].textContent as string).toContain('Bœuf bourguignon');
  });

  it('says nothing about a menu on a day with none planned', () => {
    storefront.holding(ACME);
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-menu]')).toBeNull();
  });

  it('badges a market that is under way', () => {
    storefront.holding({
      ...ACME,
      upcomingMarkets: [{ ...ACME.upcomingMarkets[0], inProgress: true }],
    });
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent as string).toContain('En cours');
  });

  it('shows a coming-soon message with the title for an unpublished storefront', () => {
    storefront.holding({ status: 'coming-soon', name: 'Chez Demo' } satisfies StorefrontViewModel);
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Bientôt en ligne');
    expect(text).toContain('Chez Demo');
  });

  it('shows a not-found message when there is no storefront', () => {
    storefront.holding(null);
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent as string).toContain('introuvable');
  });

  // The cover is the LCP element on every storefront: it must be the one image the browser
  // is told to fetch first, and its URLs are built by the loader from a bare reference.
  it('renders the cover as a priority image built by the loader', () => {
    storefront.holding({ ...ACME, coverReference: 'v7/cover' });
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    const cover = fixture.nativeElement.querySelector('app-storefront-hero img') as HTMLImageElement;
    expect(cover.getAttribute('loading')).toBe('eager');
    expect(cover.getAttribute('fetchpriority')).toBe('high');
    expect(cover.getAttribute('src')).toContain('res.cloudinary.com/test-cloud');
    expect(cover.getAttribute('src')).toContain('c_fill,ar_16:10');
    expect(cover.getAttribute('src')).toContain('v7/cover');
  });

  it('keeps the stand-photo placeholder when the vendor has no cover', () => {
    storefront.holding(ACME);
    const fixture = TestBed.createComponent(StorefrontPage);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-storefront-hero img')).toBeNull();
    expect(fixture.nativeElement.textContent as string).toContain('photo du stand');
  });
});
