import { Instant } from '@market-miam/common';

export interface PausableOrders {
  pause(pausedAt: Instant, until?: Instant): void;
}
