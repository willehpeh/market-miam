import { AvailabilityMark, BilanRecord, MarketDayClosure, MarketDayMenu, MarketDayRef, OnlineOrdersPause, VariantAvailabilityMark } from './market-day-view';

export abstract class MarketDayViewStore {
  abstract setMenu(menu: MarketDayMenu, vendorId: string): Promise<void>;
  abstract markSoldOut(mark: AvailabilityMark, vendorId: string): Promise<void>;
  abstract markAvailable(mark: AvailabilityMark, vendorId: string): Promise<void>;
  abstract markVariantSoldOut(mark: VariantAvailabilityMark, vendorId: string): Promise<void>;
  abstract markVariantAvailable(mark: VariantAvailabilityMark, vendorId: string): Promise<void>;
  abstract recordBilan(bilan: BilanRecord, vendorId: string): Promise<void>;
  abstract close(closure: MarketDayClosure, vendorId: string): Promise<void>;
  abstract reopen(day: MarketDayRef, vendorId: string): Promise<void>;
  abstract pause(pause: OnlineOrdersPause, vendorId: string): Promise<void>;
  abstract resume(day: MarketDayRef, vendorId: string): Promise<void>;
  abstract clear(): Promise<void>;
}
