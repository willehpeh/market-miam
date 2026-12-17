import { LocalDate } from '@market-miam/common';
import { DataKey } from '@market-miam/event-sourcing';
import { VendorMarketDay } from '../order';
import { FoundMarketDayKeys } from './found-market-day-keys';

export abstract class MarketDayKeyStore {
  abstract getOrCreateKeyFor(day: VendorMarketDay): Promise<DataKey>;
  abstract findKeysFor(days: VendorMarketDay[]): Promise<FoundMarketDayKeys>;
  abstract deleteBefore(date: LocalDate): Promise<void>;
}
