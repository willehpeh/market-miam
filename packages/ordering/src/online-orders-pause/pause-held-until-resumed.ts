import { OnlineOrdersPauseView } from './online-orders-pause-view';
import { PauseInForce } from './pause-in-force';

export class PauseHeldUntilResumed implements PauseInForce {
  holdsAt(): boolean {
    return true;
  }

  viewAt(): OnlineOrdersPauseView {
    return { kind: 'until-resumed' };
  }
}
