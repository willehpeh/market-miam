import { OnlineOrdersPauseView } from './online-orders-pause-view';
import { PauseState } from './pause-state';

export class NoPause implements PauseState {
  isPausedAt(): boolean {
    return false;
  }

  viewAt(): OnlineOrdersPauseView {
    return { kind: 'none' };
  }
}
