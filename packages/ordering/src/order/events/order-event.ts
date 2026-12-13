import { OrderPlaced } from './order-placed';
import { OrderNotPlaced } from './order-not-placed';
import { OrderAccepted } from './order-accepted';
import { PaymentTaken } from './payment-taken';

export type OrderEvent = OrderPlaced | OrderNotPlaced | OrderAccepted | PaymentTaken;
