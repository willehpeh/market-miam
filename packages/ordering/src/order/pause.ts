import { Instant } from '@market-miam/common';

export interface Pause {
  holdsAt(instant: Instant): boolean;
}
