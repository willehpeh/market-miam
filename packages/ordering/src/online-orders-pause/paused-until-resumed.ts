import { OnlineOrdersPauseView } from './online-orders-pause-view';
import { PauseState } from './pause-state';

export class PausedUntilResumed implements PauseState {
  isPausedAt(): boolean {
    return true;
  }

  viewAt(): OnlineOrdersPauseView {
    return { kind: 'until-resumed' };
  }
}
