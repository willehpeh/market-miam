import { OnlineOrdersPauseView } from './online-orders-pause-view';
import { PauseInForce } from './pause-in-force';

export class NoPause implements PauseInForce {
  holdsAt(): boolean {
    return false;
  }

  viewAt(): OnlineOrdersPauseView {
    return { kind: 'none' };
  }
}
