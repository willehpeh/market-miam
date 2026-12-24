import { Instant } from '@market-miam/common';
import { OnlineOrdersPauseView } from './online-orders-pause-view';

export interface PauseState {
  isPausedAt(instant: Instant): boolean;
  viewAt(instant: Instant): OnlineOrdersPauseView;
}
