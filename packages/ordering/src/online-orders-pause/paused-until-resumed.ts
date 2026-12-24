import { OnlineOrdersPauseView } from './online-orders-pause-view';
import { PauseState } from './pause-state';

export class PauseHeldUntilResumed implements PauseState {
  holdsAt(): boolean {
    return true;
  }

  viewAt(): OnlineOrdersPauseView {
    return { kind: 'until-resumed' };
  }
}
