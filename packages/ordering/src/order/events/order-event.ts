import { OrderPlaced } from './order-placed';
import { OrderNotPlaced } from './order-not-placed';
import { OrderAccepted } from './order-accepted';
import { OrderCancelled } from './order-cancelled';
import { OrderExpired } from './order-expired';
import { OrderWithdrawn } from './order-withdrawn';
import { PaymentTaken } from './payment-taken';
import { HoldReleased } from './hold-released';
import { PaymentCapturedByHand } from './payment-captured-by-hand';
import { OrderCollected } from './order-collected';
import { OrderCollectedWithoutCode } from './order-collected-without-code';
import { UnmatchedCodeEntered } from './unmatched-code-entered';
import { WrongCodeAlarmTripped } from './wrong-code-alarm-tripped';
import { DayClosedByHand } from './day-closed-by-hand';
import { OrderRefusedByClosing } from './order-refused-by-closing';
import { OrderRefusedForSoldOutDish } from './order-refused-for-sold-out-dish';
import { DayReopened } from './day-reopened';
import { OrderNotCollected } from './order-not-collected';
import { OrderForfeitedByVendor } from './order-forfeited-by-vendor';
import { PaymentRefunded } from './payment-refunded';
import { RefundFailed } from './refund-failed';
import { PaymentDisputed } from './payment-disputed';
import { DisputeWon } from './dispute-won';
import { DisputeLost } from './dispute-lost';
import { OrderRefundedInFull } from './order-refunded-in-full';
import { OrderReleased } from './order-released';
import { OrderCapturedByHand } from './order-captured-by-hand';
import { OrderDisputed } from './order-disputed';
import { CaptureRefused } from './capture-refused';
import { OrderLeftUnpaid } from './order-left-unpaid';

export type OrderEvent =
  | OrderPlaced
  | OrderNotPlaced
  | OrderAccepted
  | OrderCancelled
  | OrderExpired
  | OrderWithdrawn
  | PaymentTaken
  | PaymentCapturedByHand
  | HoldReleased
  | OrderCollected
  | OrderCollectedWithoutCode
  | UnmatchedCodeEntered
  | WrongCodeAlarmTripped
  | DayClosedByHand
  | OrderRefusedByClosing
  | OrderRefusedForSoldOutDish
  | DayReopened
  | OrderNotCollected
  | OrderForfeitedByVendor
  | PaymentRefunded
  | RefundFailed
  | PaymentDisputed
  | DisputeWon
  | DisputeLost
  | OrderRefundedInFull
  | OrderReleased
  | OrderCapturedByHand
  | OrderDisputed
  | CaptureRefused
  | OrderLeftUnpaid;
