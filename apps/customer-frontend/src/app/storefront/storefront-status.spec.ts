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
});
