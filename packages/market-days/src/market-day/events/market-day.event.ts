import { ItemMarkedAsAvailable } from './item-marked-as-available';
import { MarketDayBilanRecorded } from './market-day-bilan-recorded';
import { ItemMarkedAsSoldOut, MarketDayClosed, MarketDayReopened } from '@market-miam/market-days-published-language';
import { MarketDayMenuSet } from './market-day-menu-set';
import { VariantMarkedAsSoldOut } from './variant-marked-as-sold-out';
import { VariantMarkedAsAvailable } from './variant-marked-as-available';

export type MarketDayEvent = |
  MarketDayMenuSet |
  ItemMarkedAsSoldOut |
  ItemMarkedAsAvailable |
  MarketDayBilanRecorded |
  MarketDayClosed |
  MarketDayReopened |
  VariantMarkedAsSoldOut |
  VariantMarkedAsAvailable;
