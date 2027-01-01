import { Instant } from '@market-miam/common';
import { OnlineOrdersPauseView } from './online-orders-pause-view';
import { PauseState } from './pause-state';

export class PausedUntilResumed implements PauseState {
  constructor(private readonly _since: Instant) {}

  isPausedAt(): boolean {
    return true;
  }

  viewAt(): OnlineOrdersPauseView {
    return { kind: 'until-resumed', since: this._since.value() };
  }
}
