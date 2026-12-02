import { screen, within } from '@testing-library/angular';
import { basketFor } from '../basket/fake.basket.facade';
import { storefrontOf } from '../fake.storefront.facade';
import { StubOrderingFacade } from '../ordering/stub.ordering.facade';
import { StorefrontViewModel } from '../storefront-view-model';
import { CartePageObject } from './carte-page.page-object';

const ACME: Extract<StorefrontViewModel, { status: 'published' }> = {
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
    { itemId: 'item-2', name: 'Tarte tatin', description: 'Aux pommes', allergens: '', photo: null },
  ],
  upcomingMarkets: [],
};

describe('CartePage', () => {
  function open(view: StorefrontViewModel | null, ordering = new StubOrderingFacade()): Promise<CartePageObject> {
    return CartePageObject.render({ storefront: storefrontOf(view), ordering });
  }

  // The carte is tied to no market, so it quotes no money: the same dish sells for
  // different prices depending on which market the vendor is standing at.

  it('lists every item the vendor makes, and prices none of them', async () => {
    const page = await open(ACME);

    expect(page.heading()).toHaveTextContent('Notre carte');
    expect(page.dish('Bœuf bourguignon')).toBeInTheDocument();
    expect(page.dish('Tarte tatin')).toBeInTheDocument();
    expect(screen.queryByText(/€/)).not.toBeInTheDocument();
  });

  // A page of its own is a browse, not a list you scan past on the way to something else —
  // so the items get the big card, the same one the day's menu uses.
  it('shows each item as a card, with its photo or an icon in its place', async () => {
    const page = await open(ACME);

    expect(page.dishes()).toEqual([page.dish('Bœuf bourguignon'), page.dish('Tarte tatin')]);
    const photo = page.dishPhoto('Bœuf bourguignon');
    expect(photo.src).toBe('https://cdn.test/photo/item-1');
    expect(photo.getAttribute('srcset')).toBe('https://cdn.test/photo/item-1 800w, https://cdn.test/photo/item-1-big 1600w');
    // Without sizes the browser assumes 100vw and over-fetches from the ladder.
    expect(photo.getAttribute('sizes')).toBeTruthy();
    expect(page.queryDishPhoto('Tarte tatin')).not.toBeInTheDocument();
    expect(page.dishIcon('Tarte tatin')).toBeInTheDocument();
  });

  it('opens the item sheet from a card, keeping the icon for an item with no photo', async () => {
    const page = await open(ACME);

    const sheet = page.openDish('Tarte tatin');

    expect(sheet.dialog().open).toBe(true);
    expect(sheet.dialog()).toHaveTextContent('Aux pommes');
    expect(sheet.queryPhoto()).not.toBeInTheDocument();
    expect(sheet.icon()).toBeInTheDocument();
  });

  // INCO 1169/2011 art. 14: before anyone buys, the dish says what it contains.
  it("says what the dish contains in its sheet, under Allergènes", async () => {
    const page = await open({ ...ACME, items: [{ ...ACME.items[0], allergens: 'céleri, lait' }] });

    const sheet = page.openDish('Bœuf bourguignon');

    expect(sheet.dialog()).toHaveTextContent('Allergènes');
    expect(sheet.dialog()).toHaveTextContent('céleri, lait');
  });

  // Most visitors arrive from a search result with nothing to go back to, so the way home
  // is named after the vendor rather than being a "retour".
  it('leads back to the storefront under the vendor name', async () => {
    const page = await open(ACME);

    expect(page.storefrontLink('Acme Bakery')).toHaveAttribute('href', '/');
  });

  it('opens the item sheet with the full details when an item is clicked', async () => {
    const page = await open(ACME);

    const sheet = page.openDish('Bœuf bourguignon');

    expect(sheet.dialog().open).toBe(true);
    expect(sheet.dialog()).toHaveTextContent('Bœuf bourguignon');
    expect(sheet.dialog()).toHaveTextContent('Mijoté 7 heures');
    expect(sheet.dialog()).not.toHaveTextContent('€');
    // The same candidates as the card, so the sheet opens on a photo the browser
    // already has instead of fetching a second URL while the old pixels linger.
    const photo = sheet.photo();
    expect(photo.src).toBe('https://cdn.test/photo/item-1');
    expect(photo.getAttribute('srcset')).toBe('https://cdn.test/photo/item-1 800w, https://cdn.test/photo/item-1-big 1600w');
    expect(photo.getAttribute('sizes')).toBeTruthy();
  });

  it('lists the variants in the sheet for an item with variants', async () => {
    const page = await open({
      ...ACME,
      items: [
        {
          itemId: 'pizza',
          name: 'Pizza',
          description: 'Wood-fired',
          variants: [
            { name: 'Margherita', description: 'tomato & basil' },
            { name: 'Pepperoni', description: 'spicy' },
          ],
          allergens: '',
          photo: null,
        },
      ],
    });

    const sheet = page.openDish('Pizza');

    expect(sheet.dialog()).toHaveTextContent(/formats/i);
    expect(sheet.dialog()).toHaveTextContent('Margherita');
    expect(sheet.dialog()).toHaveTextContent('tomato & basil');
    expect(sheet.dialog()).toHaveTextContent('Pepperoni');
    expect(sheet.dialog()).toHaveTextContent('spicy');
    expect(sheet.dialog()).not.toHaveTextContent('€');
  });

  // Same reasoning as the storefront description: jsdom lays nothing out, so the class is
  // the only observable trace.
  it('keeps the paragraph breaks a vendor typed into an item and its formats', async () => {
    const page = await open({
      ...ACME,
      items: [
        {
          itemId: 'pizza',
          name: 'Pizza',
          description: 'Pâte maturée 48 h.\n\nFour à bois.',
          variants: [{ name: 'Margherita', description: '250 g\npour une personne' }],
          allergens: '',
          photo: null,
        },
      ],
    });

    const sheet = page.openDish('Pizza');

    const description = within(sheet.dialog()).getByText(/Pâte maturée/);
    const detail = within(sheet.dialog()).getByText(/250 g/);
    expect(description.textContent).toContain('\n\n');
    expect(description.className).toContain('whitespace-pre-line');
    expect(detail.className).toContain('whitespace-pre-line');
  });

  it('shows the basket link while the basket holds a dish', async () => {
    const live: StorefrontViewModel = {
      ...ACME,
      upcomingMarkets: [
        {
          date: '2026-06-18',
          weekday: 'JEU',
          day: '18',
          month: 'JUIN',
          marketName: 'Marché Saint-Antoine',
          hours: '8h – 13h30',
          address: 'Quai Saint-Antoine, Lyon',
          cancelled: false,
          inProgress: true,
          items: [{ ...ACME.items[0], priceLabel: '13,00 €', price: 1300 }],
        },
      ],
    };
    const basket = basketFor(live);
    basket.add({ itemId: 'item-1', quantity: 2 });

    const page = await CartePageObject.render({ storefront: storefrontOf(live), basket });

    expect(page.basketLink()).toHaveAccessibleName('Panier : 2 plats, 26,00 €');
  });

  it('offers nothing to add to the basket, even while the storefront takes orders', async () => {
    const page = await open(
      { ...ACME, items: [{ ...ACME.items[0], priceLabel: '13,00 €', price: 1300 }] },
      new StubOrderingFacade(true),
    );

    const sheet = page.openDish('Bœuf bourguignon');

    expect(sheet.queryButton(/Ajouter au panier/)).not.toBeInTheDocument();
  });

  it('scrolls the whole sheet content, photo and title included', async () => {
    const page = await open(ACME);

    const sheet = page.openDish('Bœuf bourguignon');

    expect(sheet.scroller()).toContainElement(sheet.photo());
    expect(sheet.scroller()).toHaveTextContent('Bœuf bourguignon');
    expect(sheet.scroller()).toHaveTextContent('Mijoté 7 heures');
  });

  // The dialog element survives between items, and an <img> keeps its old pixels on a
  // src change until the new photo decodes — so a sheet that closes full must reopen
  // empty, or the next item flashes the previous item's photo while its own downloads.
  it('empties the sheet when it closes, so the next item never opens on the previous photo', async () => {
    const page = await open(ACME);
    const sheet = page.openDish('Bœuf bourguignon');
    expect(sheet.photo()).toBeInTheDocument();

    await sheet.pressBackdrop();

    expect(sheet.dialog().open).toBe(false);
    expect(sheet.queryPhoto()).not.toBeInTheDocument();
  });

  it('closes the item sheet on a backdrop click, but not when its content is clicked', async () => {
    const page = await open(ACME);
    const sheet = page.openDish('Bœuf bourguignon');

    sheet.pressContent();
    expect(sheet.dialog().open).toBe(true);

    await sheet.pressBackdrop();
    expect(sheet.dialog().open).toBe(false);
  });

  it('dismisses the item sheet when its content is dragged past the threshold, but snaps back on a small drag', async () => {
    const page = await open(ACME);
    const sheet = page.openDish('Bœuf bourguignon');
    Object.defineProperty(sheet.dialog(), 'offsetHeight', { value: 400, configurable: true });

    sheet.dragDown(20);
    expect(sheet.dialog().open).toBe(true);

    sheet.dragDown(300);
    expect(sheet.dialog().open).toBe(false);
  });

  it('follows a finger dragging the sheet down, then settles back when let go short of the threshold', async () => {
    const page = await open(ACME);
    const sheet = page.openDish('Bœuf bourguignon');
    Object.defineProperty(sheet.dialog(), 'offsetHeight', { value: 400, configurable: true });

    sheet.touch().slideDown(30);
    expect(sheet.dialog().style.transform).toBe('translateY(30px)');
    expect(sheet.dialog().style.transition).toBe('none');

    sheet.letGo();
    expect(sheet.dialog().open).toBe(true);
    expect(sheet.dialog().style.transform).toBe('');
    expect(sheet.dialog().style.transition).toBe('');
  });

  it('scrolls instead of dragging when the sheet content is not at the top', async () => {
    const page = await open(ACME);
    const sheet = page.openDish('Bœuf bourguignon');
    Object.defineProperty(sheet.dialog(), 'offsetHeight', { value: 400, configurable: true });

    sheet.scroll(200).dragDown(300);

    expect(sheet.dialog().open).toBe(true);
    expect(sheet.dialog().style.transform).toBe('');
  });

  it('shows a coming-soon message for an unpublished storefront', async () => {
    const page = await open({ status: 'coming-soon', name: 'Chez Demo' });

    expect(page.comingSoonNotice()).toBeInTheDocument();
    expect(page.heading()).toHaveTextContent('Chez Demo');
  });

  it('shows a not-found message when there is no storefront', async () => {
    const page = await open(null);

    expect(page.notFoundNotice()).toBeInTheDocument();
  });

  // ADR 0054: a market can charge differently from the carte, so the carte's figure is
  // only a guide, and saying so is a publication requirement, not a copy preference.
  it("says its prices are indicative, the market's own governing", async () => {
    await open({ ...ACME, items: [{ ...ACME.items[0], priceLabel: '13,00 €' }] });

    expect(screen.getByText(/Prix indicatifs : seuls les prix affichés au marché font foi\./)).toBeInTheDocument();
  });

  it('says nothing about prices it does not show', async () => {
    await open(ACME);

    expect(screen.queryByText(/Prix indicatifs/)).not.toBeInTheDocument();
  });

  it('says TVA does not apply beside its prices under the franchise en base', async () => {
    await open({ ...ACME, vatExempt: true, items: [{ ...ACME.items[0], priceLabel: '13,00 €' }] });

    expect(screen.getByText(/TVA non applicable, art\. 293 B du CGI/)).toBeInTheDocument();
  });

  it('says nothing about TVA for a vendor who charges it', async () => {
    await open({ ...ACME, items: [{ ...ACME.items[0], priceLabel: '13,00 €' }] });

    expect(screen.queryByText(/293 B/)).not.toBeInTheDocument();
  });
});
