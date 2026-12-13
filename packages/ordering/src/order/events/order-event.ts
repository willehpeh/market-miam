import { OrderPlaced } from './order-placed';
import { OrderNotPlaced } from './order-not-placed';
import { OrderAccepted } from './order-accepted';

export type OrderEvent = OrderPlaced | OrderNotPlaced | OrderAccepted;
