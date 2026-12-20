import { ItemMarkedAsAvailable } from './item-marked-as-available';
import { ItemMarkedAsSoldOut } from './item-marked-as-sold-out';
import { MarketDayBilanRecorded } from './market-day-bilan-recorded';
import { MarketDayClosed, MarketDayReopened } from '@market-miam/market-days-published-language';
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
