import { Instant } from '@market-miam/common';
import { PauseLength } from './pause-length';

export class PauseForMinutes implements PauseLength {
  constructor(private readonly _minutes: number) {}

  endFrom(start: Instant): Instant {
    return start.plusMinutes(this._minutes);
  }
}
