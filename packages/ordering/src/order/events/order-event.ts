import { OrderPlaced } from './order-placed';
import { OrderNotPlaced } from './order-not-placed';
import { OrderAccepted } from './order-accepted';
import { OrderRefused } from './order-refused';
import { OrderCancelled } from './order-cancelled';
import { OrderExpired } from './order-expired';
import { OrderWithdrawn } from './order-withdrawn';
import { PaymentTaken } from './payment-taken';
import { HoldReleased } from './hold-released';
import { PaymentCapturedByHand } from './payment-captured-by-hand';
import { OrderCollected } from './order-collected';

export type OrderEvent =
  | OrderPlaced
  | OrderNotPlaced
  | OrderAccepted
  | OrderRefused
  | OrderCancelled
  | OrderExpired
  | OrderWithdrawn
  | PaymentTaken
  | PaymentCapturedByHand
  | HoldReleased
  | OrderCollected;
