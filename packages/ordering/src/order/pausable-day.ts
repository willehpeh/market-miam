import { TradingDay } from './trading-day';

export interface PausableDay {
  refusePause(): void;
  withOrdersPaused(paused: boolean): TradingDay;
}
