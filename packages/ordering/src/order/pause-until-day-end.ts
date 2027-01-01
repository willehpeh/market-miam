import { Instant } from '@market-miam/common';
import { PauseLength } from './pause-length';

export class PauseUntilDayEnd implements PauseLength {
  endFrom(_: Instant, dayEnd: Instant): Instant {
    return dayEnd;
  }
}
