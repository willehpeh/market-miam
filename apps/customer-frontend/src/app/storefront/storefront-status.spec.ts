import { CustomerStorefront } from './customer-storefront';
import { publishedStorefront, toViewModel } from './storefront-view-model';
import { storefrontStatus, StorefrontStatusViewModel } from './storefront-status';

type Market = Extract<CustomerStorefront, { status: 'published' }>['upcomingMarkets'][number];

const lices = (changes: Partial<Market> = {}): Market => ({
  marketId: 'market-1',
  date: '2026-12-22',
  weekday: 'TUE',
  marketName: 'Marché des Lices',
  startTime: '08:00',
  endTime: '13:00',
  street: 'place des Lices',
  town: 'Rennes',
  cancelled: false,
  inProgress: false,
  items: [],
  soldOutItemIds: [],
  soldOutVariantIds: {},
  ...changes,
});

const sainteTherese = (changes: Partial<Market> = {}): Market =>
  lices({ marketId: 'market-2', date: '2027-01-05', marketName: 'Marché Sainte-Thérèse', startTime: '07:30', endTime: '12:30', street: 'place Sainte-Thérèse', ...changes });

const TODAY_AT_LICES = 'Aujourd’hui · Marché des Lices, place des Lices, Rennes';

function statusOf(markets: Market[], takingOrders = false): StorefrontStatusViewModel {
  const storefront: CustomerStorefront = { status: 'published', editeur: null, name: 'Chez Test', description: '', phone: '', coverPhoto: null, cartePricesVisible: true, items: [], upcomingMarkets: markets };
  return storefrontStatus(publishedStorefront(toViewModel(storefront))?.upcomingMarkets ?? [], takingOrders);
}

describe('The storefront’s status', () => {
  it('says orders are open until the day’s end, today, at its market and place', () => {
    expect(statusOf([lices({ inProgress: true })], true)).toEqual({
      tone: 'open',
      headline: 'Commandes ouvertes · jusqu’à 13h',
      detail: 'Aujourd’hui · Marché des Lices, place des Lices, Rennes',
    });
  });

  it('says orders are paused, until when they resume', () => {
    const paused = lices({ inProgress: true, pause: { kind: 'timed', until: '2026-12-22T11:15:00.000Z' } });

    expect(statusOf([paused])).toEqual({ tone: 'paused', headline: 'Commandes en pause jusqu’à 12h15', detail: TODAY_AT_LICES });
  });

  it('says online orders are over once a pause runs to the market’s end, where a shorter one says until when', () => {
    const stopped = lices({ inProgress: true, pause: { kind: 'timed', until: '2026-12-22T12:00:00.000Z' } });

    expect(statusOf([stopped])).toEqual({ tone: 'paused', headline: 'Fin des commandes en ligne', detail: TODAY_AT_LICES });
  });

  it('says nothing of a late opening before the market opens: the day’s status, as with no pause', () => {
    const heldPastTheOpening = lices({ pause: { kind: 'timed', until: '2026-12-22T07:15:00.000Z' } });

    expect(statusOf([heldPastTheOpening])).toEqual(statusOf([lices()]));
  });

  it('says orders are paused, with no time, until the stall resumes them', () => {
    const paused = lices({ inProgress: true, pause: { kind: 'until-resumed' } });

    expect(statusOf([paused])).toEqual({ tone: 'paused', headline: 'Commandes en pause', detail: TODAY_AT_LICES });
  });

  it('says the stall is at the market until its end, when it takes no orders online', () => {
    expect(statusOf([lices({ inProgress: true })])).toEqual({ tone: 'quiet', headline: 'Au marché jusqu’à 13h', detail: TODAY_AT_LICES });
  });

  it('says a market opening today is today, with its hours', () => {
    expect(statusOf([lices({ opensToday: true })])).toEqual({
      tone: 'quiet',
      headline: 'Aujourd’hui · 8h – 13h',
      detail: 'Marché des Lices, place des Lices, Rennes',
    });
  });

  it('names the date of a market on a later day, with a short month, then its hours, market and town', () => {
    expect(statusOf([sainteTherese()])).toEqual({
      tone: 'quiet',
      headline: 'Prochain marché · mardi 5 janv.',
      detail: '7h30 – 12h30 · Marché Sainte-Thérèse, Rennes',
    });
  });

  it('says the next market is cancelled, and names the one after it', () => {
    expect(statusOf([lices({ cancelled: true }), sainteTherese()])).toEqual({
      tone: 'quiet',
      headline: 'Marché du mardi 22 déc. annulé',
      detail: 'Prochain marché · mardi 5 janv., Marché Sainte-Thérèse',
    });
  });

  it('says the next market is cancelled, with nothing after it when none is planned', () => {
    expect(statusOf([lices({ cancelled: true })])).toEqual({ tone: 'quiet', headline: 'Marché du mardi 22 déc. annulé' });
  });

  it('says no market is planned, with nothing more', () => {
    expect(statusOf([])).toEqual({ tone: 'quiet', headline: 'Pas de marché prévu pour le moment' });
  });
});
