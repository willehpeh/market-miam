import { MarketViewModel } from './storefront-view-model';

export type StorefrontStatusViewModel = { tone: 'open' | 'paused' | 'quiet'; headline: string; detail?: string };

export function storefrontStatus(markets: MarketViewModel[], takingOrders: boolean): StorefrontStatusViewModel {
  const [next] = markets;
  if (next?.inProgress && takingOrders) {
    return { tone: 'open', headline: `Commandes ouvertes · jusqu’à ${next.closesAt}`, detail: `Aujourd’hui · ${next.place}` };
  }
  return { tone: 'quiet', headline: 'Pas de marché prévu pour le moment' };
}
