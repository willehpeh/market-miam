import { Instant } from '@market-miam/common';
import { OnlineOrdersPauseView } from './online-orders-pause-view';

export interface PauseInForce {
  holdsAt(instant: Instant): boolean;
  viewAt(instant: Instant): OnlineOrdersPauseView;
}
