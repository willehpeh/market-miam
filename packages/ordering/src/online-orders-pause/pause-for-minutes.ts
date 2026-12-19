import { Instant } from '@market-miam/common';
import { InvalidPauseLengthError } from './invalid-pause-length.error';
import { PauseLength } from './pause-length';

export class PauseForMinutes implements PauseLength {
  constructor(private readonly _minutes: number) {
    if (_minutes <= 0 || !Number.isInteger(_minutes)) {
      throw new InvalidPauseLengthError();
    }
  }

  endFrom(start: Instant): Instant {
    return start.plusMinutes(this._minutes);
  }
}
