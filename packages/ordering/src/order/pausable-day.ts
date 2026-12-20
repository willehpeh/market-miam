import { Instant } from '@market-miam/common';
import { PausableOrders } from './pausable-orders';
import { PauseLength } from './pause-length';
import { TradingDay } from './trading-day';

export interface PausableDay {
  pause(orders: PausableOrders, pausedAt: Instant, length: PauseLength): void;
  withOrdersPaused(paused: boolean): TradingDay;
}
