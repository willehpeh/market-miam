import { Instant } from '@market-miam/common';
import { Pause } from './pause';
import { TradingDay } from './trading-day';

export interface PausableDay {
  refusePause(): void;
  pausedBy(pause: Pause, instant: Instant): TradingDay;
}
