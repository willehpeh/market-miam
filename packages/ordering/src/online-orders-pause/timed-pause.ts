import { Instant } from '@market-miam/common';
import { OnlineOrdersPauseView } from './online-orders-pause-view';
import { PauseState } from './pause-state';

export class TimedPause implements PauseState {
  constructor(private readonly _until: Instant) {}

  isPausedAt(instant: Instant): boolean {
    return instant.isBefore(this._until);
  }

  viewAt(instant: Instant): OnlineOrdersPauseView {
    return this.isPausedAt(instant) ? { kind: 'timed', until: this._until.value() } : { kind: 'none' };
  }
}
