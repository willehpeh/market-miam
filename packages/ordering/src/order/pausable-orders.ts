import { Instant } from '@market-miam/common';
import { PauseLength } from './pause-length';

export interface PausableOrders {
  begin(pausedAt: Instant, length: PauseLength): void;
}
