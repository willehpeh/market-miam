import { Instant, LocalTime } from '@market-miam/common';
import { InvalidPauseDurationError } from './errors';

export class PauseDuration {
  constructor(private readonly _minutes: number) {
    if (!Number.isInteger(_minutes) || _minutes <= 0) {
      throw new InvalidPauseDurationError();
    }
  }

  after(start: Instant): LocalTime {
    return start.plusMinutes(this._minutes).inParis().time();
  }
}
