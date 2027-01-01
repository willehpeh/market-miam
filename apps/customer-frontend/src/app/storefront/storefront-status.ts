import { MarketViewModel } from './storefront-view-model';

export type StorefrontStatusViewModel = { tone: 'open' | 'paused' | 'quiet'; headline: string; detail?: string };

const NONE_PLANNED: StorefrontStatusViewModel = { tone: 'quiet', headline: 'Pas de marché prévu pour le moment' };

export function storefrontStatus(markets: MarketViewModel[], takingOrders: boolean): StorefrontStatusViewModel {
  const [next, after] = markets;
  if (!next) {
    return NONE_PLANNED;
  }
  if (next.cancelled) {
    return cancelled(next, after);
  }
  if (next.inProgress) {
    return { ...trading(next, takingOrders), detail: `Aujourd’hui · ${next.place}` };
  }
  return next.opensToday ? openingToday(next) : onALaterDay(next);
}

function trading(market: MarketViewModel, takingOrders: boolean): StorefrontStatusViewModel {
  if (market.pause?.lastsToTheClose) {
    return { tone: 'paused', headline: 'Fin des commandes en ligne' };
  }
  if (market.pause) {
    return { tone: 'paused', headline: ['Commandes en pause', market.pause.resumesAt].filter(Boolean).join(' jusqu’à ') };
  }
  return takingOrders
    ? { tone: 'open', headline: `Commandes ouvertes · jusqu’à ${market.closesAt}` }
    : { tone: 'quiet', headline: `Au marché jusqu’à ${market.closesAt}` };
}

function openingToday(market: MarketViewModel): StorefrontStatusViewModel {
  return { tone: 'quiet', headline: `Aujourd’hui · ${market.hours}`, detail: market.place };
}

function onALaterDay(market: MarketViewModel): StorefrontStatusViewModel {
  return {
    tone: 'quiet',
    headline: `Prochain marché · ${market.fullDate}`,
    detail: `${market.hours} · ${market.marketName}, ${market.town}`,
  };
}

function cancelled(market: MarketViewModel, after?: MarketViewModel): StorefrontStatusViewModel {
  const headline = `Marché du ${market.fullDate} annulé`;
  return after
    ? { tone: 'quiet', headline, detail: `Prochain marché · ${after.fullDate}, ${after.marketName}` }
    : { tone: 'quiet', headline };
}
