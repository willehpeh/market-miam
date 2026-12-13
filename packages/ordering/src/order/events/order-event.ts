import { OrderPlaced } from './order-placed';
import { OrderNotPlaced } from './order-not-placed';
import { OrderAccepted } from './order-accepted';
import { OrderRefused } from './order-refused';
import { OrderCancelled } from './order-cancelled';
import { OrderExpired } from './order-expired';
import { PaymentTaken } from './payment-taken';
import { HoldReleased } from './hold-released';

export type OrderEvent = OrderPlaced | OrderNotPlaced | OrderAccepted | OrderRefused | OrderCancelled | OrderExpired | PaymentTaken | HoldReleased;
