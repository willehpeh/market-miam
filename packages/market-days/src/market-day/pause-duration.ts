import { Instant, LocalTime } from '@market-miam/common';

export class PauseDuration {
  constructor(private readonly _minutes: number) {}

  after(start: Instant): LocalTime {
    return start.plusMinutes(this._minutes).inParis().time();
  }
}
