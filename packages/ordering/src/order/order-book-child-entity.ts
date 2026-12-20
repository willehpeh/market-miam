import { OrderEvent } from './events';

export interface OrderBookChildEntity {
  raisedEvents(): OrderEvent[];
  purgeRaisedEvents(): void;
}
