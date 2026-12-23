import { screen } from '@testing-library/angular';
import { MenuEditorPageObject } from './menu-editor.page-object';
import { FakeMarketDayFacade, marketDaysOf } from './fake.market-day.facade';
import { testMarketDayView as day } from './test-market-day-view.builder';
import { catalogueOf, FakeCatalogueFacade } from '../catalogue/fake.catalogue.facade';
import { CatalogueItemView } from '../catalogue/catalogue';
import { catalogueItem } from '../catalogue/catalogue-item.builder';
import { FakeMarketPricesFacade, pricesOf } from '../market-prices/fake.market-prices.facade';
import { FakeSellingRecordFacade } from '../selling-record/fake.selling-record.facade';
import { Bilan } from '../selling-record/selling-record';
import { ItemOutcome } from './market-days';

const item = (itemId: string, name: string): CatalogueItemView => catalogueItem({ itemId, name });

// Oldest bilan first, as the fold hands them over. The dates only have to increase: nothing
// on this screen shows them, and only their order decides the tie-break.
const brought = (
  marketId: string,
  itemId: string,
  ...outcomes: ItemOutcome[]
): Record<string, Record<string, Bilan[]>> => ({
  [marketId]: { [itemId]: outcomes.map((outcome, index) => ({ date: `2026-07-0${index + 1}`, outcome })) },
});

// A selling record that has already loaded these bilans.
function recordOf(bilans: Record<string, Record<string, Bilan[]>>): FakeSellingRecordFacade {
  const record = new FakeSellingRecordFacade();
  record.bilans.set(bilans);
  return record;
}

type Feeds = {
  marketDays: FakeMarketDayFacade;
  catalogue: FakeCatalogueFacade;
  prices: FakeMarketPricesFacade;
  record: FakeSellingRecordFacade;
};

describe('MenuEditor', () => {
  it('waits while the days are still arriving', async () => {
    const marketDays = new FakeMarketDayFacade();
    marketDays.loading.set(true);
    const page = await MenuEditorPageObject.render({ marketDays });

    expect(page.loadingStatus()).toBeTruthy();
  });

  // Days can land before the carte: without gating on both, the editor briefly claims
  // "Votre carte est vide" while the catalogue is still on the wire.
  it('keeps waiting while the catalogue is still arriving', async () => {
    const catalogue = new FakeCatalogueFacade();
    catalogue.loading.set(true);
    const page = await MenuEditorPageObject.render({ marketDays: marketDaysOf(day()), catalogue });

    expect(page.loadingStatus()).toBeTruthy();
    expect(screen.queryByText(/votre carte est vide/i)).toBeNull();
  });

  it.each([
    ['the days', (feeds: Feeds) => feeds.marketDays.failed.set(true)],
    ['the catalogue', (feeds: Feeds) => feeds.catalogue.failed.set(true)],
    ['the market prices', (feeds: Feeds) => feeds.prices.failed.set(true)],
  ])('says the menu could not be loaded when %s failed to arrive', async (_feed, fail) => {
    const feeds = {
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(item('item-1', 'Bœuf bourguignon')),
      prices: new FakeMarketPricesFacade(),
      record: new FakeSellingRecordFacade(),
    };
    fail(feeds);
    const page = await MenuEditorPageObject.render(feeds);

    expect(screen.getByText("Le menu n'a pas pu être chargé.")).toBeInTheDocument();
    expect(page.querySaveButton()).toBeNull();
  });

  it('asks every feed again when the vendor retries', async () => {
    const feeds = {
      marketDays: new FakeMarketDayFacade(),
      catalogue: new FakeCatalogueFacade(),
      prices: new FakeMarketPricesFacade(),
      record: new FakeSellingRecordFacade(),
    };
    feeds.prices.failed.set(true);
    const page = await MenuEditorPageObject.render(feeds);
    feeds.marketDays.loaded = feeds.catalogue.loaded = feeds.prices.loaded = feeds.record.loaded = false;

    page.retry();

    expect(feeds.marketDays.loaded).toBe(true);
    expect(feeds.catalogue.loaded).toBe(true);
    expect(feeds.prices.loaded).toBe(true);
    expect(feeds.record.loaded).toBe(true);
  });

  it('says so when the carte is empty', async () => {
    await MenuEditorPageObject.render({ marketDays: marketDaysOf(day()) });

    expect(screen.getByText(/votre carte est vide/i)).toBeInTheDocument();
  });

  it('edits the date it was opened on, not another date at the same market', async () => {
    const page = await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day({ date: '2026-08-22', closed: true }), day()),
      catalogue: catalogueOf(item('item-1', 'Bourguignon')),
    });

    expect(screen.queryByText('Stand fermé')).toBeNull();
    expect(page.querySaveButton()).not.toBeNull();
  });

  // A stale bookmark, or a schedule amended since. Saying so beats a silent bounce, and
  // there is no save button in this branch to wipe a menu with.
  it('says so when the day is no longer scheduled', async () => {
    const page = await MenuEditorPageObject.render({ marketDays: marketDaysOf(day({ marketId: 'market-9' })) });

    expect(screen.getByText(/ce marché n.est plus programmé/i)).toBeTruthy();
    expect(page.querySaveButton()).toBeNull();
  });

  it('names the day it is planning', async () => {
    await MenuEditorPageObject.render({ marketDays: marketDaysOf(day()) });

    expect(screen.getByRole('heading', { name: /samedi 15 août/i })).toBeTruthy();
    expect(screen.getByText(/Marché de la Croix-Rousse/)).toBeTruthy();
  });

  it('offers the whole catalogue, ticking what the day already carries', async () => {
    const page = await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day({ itemIds: ['item-2'] })),
      catalogue: catalogueOf(item('item-1', 'Bourguignon'), item('item-2', 'Tatin')),
    });

    expect(page.dish(/Bourguignon/)).not.toBeChecked();
    expect(page.dish(/Tatin/)).toBeChecked();
  });

  it('saves the whole menu, not just what changed', async () => {
    const marketDays = marketDaysOf(day({ itemIds: ['item-2'] }));
    const page = await MenuEditorPageObject.render({
      marketDays,
      catalogue: catalogueOf(item('item-1', 'Bourguignon'), item('item-2', 'Tatin')),
    });

    page.tickDish(/Bourguignon/).save();

    expect(marketDays.savedMenu).toEqual({
      marketId: 'market-1',
      date: '2026-08-15',
      itemIds: ['item-2', 'item-1'],
    });
  });

  // Clearing a day is an empty set, not a delete.
  it('clears the day when every item is unticked', async () => {
    const marketDays = marketDaysOf(day({ itemIds: ['item-1'] }));
    const page = await MenuEditorPageObject.render({
      marketDays,
      catalogue: catalogueOf(item('item-1', 'Bourguignon')),
    });

    page.untickDish(/Bourguignon/).save();

    expect(marketDays.savedMenu).toEqual({ marketId: 'market-1', date: '2026-08-15', itemIds: [] });
  });

  it('loads every feed it needs', async () => {
    const marketDays = new FakeMarketDayFacade();
    const catalogue = new FakeCatalogueFacade();
    const prices = new FakeMarketPricesFacade();
    const record = new FakeSellingRecordFacade();
    await MenuEditorPageObject.render({ marketDays, catalogue, prices, record });

    expect(marketDays.loaded).toBe(true);
    expect(catalogue.loaded).toBe(true);
    expect(prices.loaded).toBe(true);
    expect(record.loaded).toBe(true);
  });

  // Two doorways in (decision 10, and decision 51's unplanned today), so backing out goes
  // where the card would send them now rather than always to the dashboard.
  it('backs out to the live screen when the day is a planned today', async () => {
    const page = await MenuEditorPageObject.render({ marketDays: marketDaysOf(day({ phase: 'due', itemIds: ['item-1'] })) });

    expect(page.backLink().getAttribute('href')).toBe('/dashboard/market/market-1/2026-08-15/live');
  });

  it('backs out to the dashboard when the day has no live screen to go back to', async () => {
    const page = await MenuEditorPageObject.render({ marketDays: marketDaysOf(day({ phase: 'due' })) });

    expect(page.backLink().getAttribute('href')).toBe('/dashboard');
  });

  // Decision 53: browser-back after closing is one gesture, and a hand-typed URL lands the
  // same way — a normal editor would offer an Enregistrer decision 29 refuses in silence.
  it('renders the closed state in place of the list', async () => {
    const page = await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day({ phase: 'due', closed: true })),
      catalogue: catalogueOf(item('item-1', 'Bourguignon')),
    });

    expect(screen.getByText('Stand fermé')).toBeTruthy();
    expect(page.querySaveButton()).toBeNull();
    expect(screen.queryByText('Bourguignon')).toBeNull();
  });

  // Decision 53: the undo is one tap where the state renders, not a link to somewhere it
  // renders better — this is the path of the tap nobody meant.
  it('reopens the stand from the editor', async () => {
    const marketDays = marketDaysOf(day({ phase: 'due', closed: true }));
    const page = await MenuEditorPageObject.render({ marketDays });

    page.reopenStand();

    expect(marketDays.closures).toEqual([{ marketId: 'market-1', date: '2026-08-15', closed: false }]);
  });

  // The picker quoted the carte price at every market, which for a market with its own
  // prices is a number the customer will not be charged.
  it('quotes a dish at what this market charges', async () => {
    await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(item('item-1', 'Bœuf bourguignon')),
      prices: pricesOf({ 'market-1': { 'item-1': 1500 } }),
    });

    expect(screen.getByText(/15,00/)).toBeInTheDocument();
  });

  it('marks the dishes it is quoting at a market price', async () => {
    await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(item('item-1', 'Bœuf bourguignon'), item('item-2', 'Tarte aux pommes')),
      prices: pricesOf({ 'market-1': { 'item-1': 1500 } }),
    });

    expect(screen.getAllByText(/tarif marché/i)).toHaveLength(1);
  });

  it('quotes the carte price where this market sets none', async () => {
    await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(item('item-1', 'Bœuf bourguignon')),
      prices: pricesOf({ 'market-9': { 'item-1': 1500 } }),
    });

    expect(screen.getByText(/13,00/)).toBeInTheDocument();
    expect(screen.queryByText(/tarif marché/i)).toBeNull();
  });

  it('quotes a flat dish at its one price alone', async () => {
    await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(item('item-1', 'Bœuf bourguignon')),
    });

    expect(screen.getByText(/13,00/)).toHaveTextContent(/^13,00 €$/);
  });

  const pizza = () =>
    catalogueItem({
      itemId: 'pizza',
      name: 'Pizza',
      price: undefined,
      variants: [
        { name: 'Margherita', description: '', price: 900 },
        { name: 'Pepperoni', description: '', price: 1200 },
      ],
    });

  it('takes the cheapest variant at what this market charges for it', async () => {
    await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(pizza()),
      prices: pricesOf({ 'market-1': { pizza: { Margherita: 800 } } }),
    });

    expect(screen.getByText(/dès\s+8,00/)).toBeInTheDocument();
    expect(screen.getByText(/tarif marché/i)).toBeInTheDocument();
  });

  // The cue describes the figure beside it. A market price on the dearer variant does not
  // change what "dès" names, so the row still quotes — and reads as — the carte's.
  it('leaves the row uncued when the cheapest variant is still the carte\'s', async () => {
    await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(pizza()),
      prices: pricesOf({ 'market-1': { pizza: { Pepperoni: 1400 } } }),
    });

    expect(screen.getByText(/dès\s+9,00/)).toBeInTheDocument();
    expect(screen.queryByText(/tarif marché/i)).toBeNull();
  });

  it('takes a market price that undercuts a dearer variant', async () => {
    await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(pizza()),
      prices: pricesOf({ 'market-1': { pizza: { Pepperoni: 500 } } }),
    });

    expect(screen.getByText(/dès\s+5,00/)).toBeInTheDocument();
    expect(screen.getByText(/tarif marché/i)).toBeInTheDocument();
  });

  // No price editing from a day: editing here would imply the price belongs to this day,
  // and it belongs to the market — the edit would silently move every other day at it.
  it('sends the vendor to the market for its prices rather than editing them here', async () => {
    const page = await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(item('item-1', 'Bœuf bourguignon')),
    });

    expect(page.marketPricesLink()).toHaveAttribute('href', '/dashboard/market-prices/market-1');
  });

  // Prices landing after the carte would quote every dish at its carte price for a frame —
  // the very number this screen exists to stop showing.
  it('keeps waiting while this market\'s prices are still arriving', async () => {
    const prices = new FakeMarketPricesFacade();
    prices.loading.set(true);
    const page = await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(item('item-1', 'Bœuf bourguignon')),
      prices,
    });

    expect(page.loadingStatus()).toBeTruthy();
    expect(screen.queryByText(/13,00/)).toBeNull();
  });

  it('names the pile under a dish it has brought to this market before', async () => {
    await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(item('item-1', 'Bourguignon')),
      record: recordOf(brought('market-1', 'item-1', 'sold_out', 'sold_out', 'did_well')),
    });

    expect(screen.getByText('Toujours épuisé')).toBeTruthy();
  });

  // The row is a <label> around a checkbox, so anything inside it is read out as part of
  // the control's name. The pile is a claim about the dish, not a name for the tick —
  // and text inside the label is also a tap that ticks the dish when the vendor meant to
  // read it (decision 14). Guards the structure, which the visuals are free to move.
  it('keeps the pile out of the name of the checkbox it sits under', async () => {
    const page = await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(item('item-1', 'Bourguignon')),
      record: recordOf(brought('market-1', 'item-1', 'sold_out', 'sold_out', 'sold_out')),
    });

    expect(page.dish(/Bourguignon/)).toBeTruthy();
    expect(page.queryDish(/Toujours épuisé/)).toBeNull();
  });

  it('calls a dish that mostly did well Ça part bien', async () => {
    await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(item('item-1', 'Bourguignon')),
      record: recordOf(brought('market-1', 'item-1', 'did_well', 'did_well', 'sold_out')),
    });

    expect(screen.getByText('Ça part bien')).toBeTruthy();
  });

  // Moins bien vendu is a fair thing to tick once and a scolding thing to read down a
  // column; Il en reste is what the vendor says out loud about a tray that came home.
  it('calls a dish that mostly came home Il en reste', async () => {
    await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(item('item-1', 'Bourguignon')),
      record: recordOf(brought('market-1', 'item-1', 'did_not_do_well', 'did_not_do_well', 'did_well')),
    });

    expect(screen.getByText('Il en reste')).toBeTruthy();
  });

  // Not a failure to classify but a real finding: this dish rides on weather or crowd, and
  // burying it in an unclassified bucket would hide what most deserves the vendor's own
  // judgment (decision 7).
  it('calls a dish with no dominant outcome Ça dépend des jours', async () => {
    await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(item('item-1', 'Bourguignon')),
      record: recordOf(brought('market-1', 'item-1', 'sold_out', 'did_well', 'did_not_do_well')),
    });

    expect(screen.getByText('Ça dépend des jours')).toBeTruthy();
  });

  // Shows its answers and claims nothing. Three is where a pile starts being a claim, so
  // two sold-out mornings must not read as Toujours épuisé.
  it('claims nothing about a dish with only two bilans here', async () => {
    await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(item('item-1', 'Bourguignon')),
      record: recordOf(brought('market-1', 'item-1', 'sold_out', 'sold_out')),
    });

    expect(screen.getByText('Trop tôt pour dire')).toBeTruthy();
    expect(screen.queryByText('Toujours épuisé')).toBeNull();
  });

  // Jamais apporté ici is a pile on the record page, where it is the only forward-looking
  // one. Here it would be a line under most of the carte saying nothing.
  it('says nothing under a dish it has never brought here', async () => {
    await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(item('item-1', 'Bourguignon'), item('item-2', 'Tatin')),
      record: recordOf(brought('market-1', 'item-1', 'sold_out', 'sold_out', 'sold_out')),
    });

    expect(screen.getByText('Toujours épuisé')).toBeTruthy();
    expect(screen.queryByText('Trop tôt pour dire')).toBeNull();
  });

  // The clientele is the market's, not the carte's: a dish that empties at la Croix-Rousse
  // can come home from Monplaisir, and a line pooling the two describes no morning the
  // vendor will actually have (decision 2).
  it('reads only what this market said, never another market\'s', async () => {
    await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(item('item-1', 'Bourguignon')),
      record: recordOf(brought('market-9', 'item-1', 'sold_out', 'sold_out', 'sold_out')),
    });

    expect(screen.queryByText('Toujours épuisé')).toBeNull();
  });

  // Two outcomes can both reach half. The recent morning is the one that describes the
  // clientele the vendor is packing for tomorrow, so it breaks the tie.
  it('breaks a tie toward the most recent bilan', async () => {
    await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(item('item-1', 'Bourguignon')),
      record: recordOf(brought('market-1', 'item-1', 'sold_out', 'sold_out', 'did_well', 'did_well')),
    });

    expect(screen.getByText('Ça part bien')).toBeTruthy();
    expect(screen.queryByText('Toujours épuisé')).toBeNull();
  });

  // A fourth feed landing late would reflow every row under the vendor's thumb — the pile
  // line appearing after the fact moves the row below it while they are aiming at it.
  it('keeps waiting while the selling record is still arriving', async () => {
    const record = new FakeSellingRecordFacade();
    record.loading.set(true);
    const page = await MenuEditorPageObject.render({
      marketDays: marketDaysOf(day()),
      catalogue: catalogueOf(item('item-1', 'Bourguignon')),
      record,
    });

    expect(page.loadingStatus()).toBeTruthy();
    expect(screen.queryByText('Bourguignon')).toBeNull();
  });

  describe('a dish with several formats', () => {
    const samoussas = (): CatalogueItemView =>
      catalogueItem({
        itemId: 'samoussas',
        name: 'Samoussas',
        price: undefined,
        variants: [
          { id: 'six', name: '6 pièces', description: '', price: 600 },
          { id: 'twelve', name: '12 pièces', description: '', price: 1100 },
        ],
      });

    it('shows under a ticked dish each of its formats, ticked', async () => {
      const page = await MenuEditorPageObject.render({ marketDays: marketDaysOf(day({ itemIds: ['samoussas'] })), catalogue: catalogueOf(samoussas()) });

      expect(page.format(/Samoussas/, /6 pièces/)).toBeChecked();
      expect(page.format(/Samoussas/, /12 pièces/)).toBeChecked();
    });

    it('shows no formats under a dish that is not ticked', async () => {
      const page = await MenuEditorPageObject.render({ marketDays: marketDaysOf(day()), catalogue: catalogueOf(samoussas()) });

      expect(page.queryFormats(/Samoussas/)).toBeNull();
    });

    it('prices each format at what this market charges for it', async () => {
      const page = await MenuEditorPageObject.render({
        marketDays: marketDaysOf(day({ itemIds: ['samoussas'] })),
        catalogue: catalogueOf(samoussas()),
        prices: pricesOf({ 'market-1': { samoussas: { '12 pièces': 1000 } } }),
      });

      expect(page.formatRow(/Samoussas/, /6 pièces/)).toHaveTextContent('6,00');
      expect(page.formatRow(/Samoussas/, /12 pièces/)).toHaveTextContent('10,00');
    });

    it('saves a format unticked as left off the menu', async () => {
      const marketDays = marketDaysOf(day({ itemIds: ['samoussas'] }));
      const page = await MenuEditorPageObject.render({ marketDays, catalogue: catalogueOf(samoussas()) });

      page.toggleFormat(/Samoussas/, /12 pièces/).save();

      expect(marketDays.savedMenu).toEqual({ marketId: 'market-1', date: '2026-08-15', itemIds: ['samoussas'], leftOffVariantIds: { samoussas: ['twelve'] } });
    });

    const withoutTheTwelve = { leftOffVariantIds: { samoussas: ['twelve'] } };

    it('shows unticked a format the day already leaves off', async () => {
      const page = await MenuEditorPageObject.render({ marketDays: marketDaysOf(day({ itemIds: ['samoussas'], ...withoutTheTwelve })), catalogue: catalogueOf(samoussas()) });

      expect(page.format(/Samoussas/, /12 pièces/)).not.toBeChecked();
      expect(page.format(/Samoussas/, /6 pièces/)).toBeChecked();
    });

    it('saves a format ticked again as back on the menu', async () => {
      const marketDays = marketDaysOf(day({ itemIds: ['samoussas'], ...withoutTheTwelve }));
      const page = await MenuEditorPageObject.render({ marketDays, catalogue: catalogueOf(samoussas()) });

      page.toggleFormat(/Samoussas/, /12 pièces/).save();

      expect(marketDays.savedMenu).toEqual({ marketId: 'market-1', date: '2026-08-15', itemIds: ['samoussas'] });
    });

    it('unticks the dish once its last format is unticked', async () => {
      const marketDays = marketDaysOf(day({ itemIds: ['samoussas'], ...withoutTheTwelve }));
      const page = await MenuEditorPageObject.render({ marketDays, catalogue: catalogueOf(samoussas()) });

      page.toggleFormat(/Samoussas/, /6 pièces/);

      expect(page.dish(/Samoussas/)).not.toBeChecked();
      expect(page.save() && marketDays.savedMenu).toEqual({ marketId: 'market-1', date: '2026-08-15', itemIds: [] });
    });

    it('ticks every format of a dish ticked again', async () => {
      const page = await MenuEditorPageObject.render({ marketDays: marketDaysOf(day({ itemIds: ['samoussas'], ...withoutTheTwelve })), catalogue: catalogueOf(samoussas()) });

      page.untickDish(/Samoussas/).tickDish(/Samoussas/);

      expect(page.format(/Samoussas/, /12 pièces/)).toBeChecked();
    });

    it('quotes the dish at the cheapest of the formats still ticked, alone once one is left', async () => {
      const page = await MenuEditorPageObject.render({ marketDays: marketDaysOf(day({ itemIds: ['samoussas'] })), catalogue: catalogueOf(samoussas()) });

      page.toggleFormat(/Samoussas/, /6 pièces/);

      expect(page.dishRow(/Samoussas/)).toHaveTextContent('11,00');
      expect(page.dishRow(/Samoussas/)).not.toHaveTextContent('dès');
    });
  });
});
