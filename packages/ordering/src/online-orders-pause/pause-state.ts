import { Instant } from '@market-miam/common';
import { OnlineOrdersPauseView } from './online-orders-pause-view';

export interface PauseState {
  holdsAt(instant: Instant): boolean;
  viewAt(instant: Instant): OnlineOrdersPauseView;
}
