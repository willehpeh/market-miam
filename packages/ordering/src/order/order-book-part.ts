import { OrderEvent } from './events';

export interface OrderBookPart {
  raisedEvents(): OrderEvent[];
  purgeRaisedEvents(): void;
}
