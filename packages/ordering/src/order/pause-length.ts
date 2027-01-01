import { Instant } from '@market-miam/common';

export interface PauseLength {
  endFrom(start: Instant, dayEnd: Instant): Instant | undefined;
}
