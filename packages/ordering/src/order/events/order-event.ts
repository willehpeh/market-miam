import { OrderPlaced } from './order-placed';
import { OrderNotPlaced } from './order-not-placed';

export type OrderEvent = OrderPlaced | OrderNotPlaced;
