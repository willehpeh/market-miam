import { Instant } from '@market-miam/common';
import { PauseLength } from './pause-length';

export interface PausableOrders {
  pause(pausedAt: Instant, length: PauseLength): void;
}
