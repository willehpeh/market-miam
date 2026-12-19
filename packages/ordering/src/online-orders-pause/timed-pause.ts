import { Instant } from '@market-miam/common';
import { OnlineOrdersPauseView } from './online-orders-pause-view';
import { PauseInForce } from './pause-in-force';

export class TimedPause implements PauseInForce {
  constructor(private readonly _until: Instant) {}

  holdsAt(instant: Instant): boolean {
    return instant.isBefore(this._until);
  }

  viewAt(instant: Instant): OnlineOrdersPauseView {
    return this.holdsAt(instant) ? { kind: 'timed', until: this._until.value() } : { kind: 'none' };
  }
}
