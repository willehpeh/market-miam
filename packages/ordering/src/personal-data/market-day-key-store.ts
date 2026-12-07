import { VendorMarketDay } from '../order';

export abstract class MarketDayKeyStore {
  abstract getOrCreateKeyFor(day: VendorMarketDay): Promise<Buffer>;
  abstract findKeysFor(days: VendorMarketDay[]): Promise<Map<string, Buffer>>;
}
