import { Instant } from '@market-miam/common';
import { PauseInForce } from './pause-in-force';

export class TimedPause implements PauseInForce {
  constructor(private readonly _until: Instant) {}

  holdsAt(instant: Instant): boolean {
    return instant.isBefore(this._until);
  }
}
