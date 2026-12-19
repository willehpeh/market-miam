import { Instant } from '@market-miam/common';

export interface PauseInForce {
  holdsAt(instant: Instant): boolean;
}
