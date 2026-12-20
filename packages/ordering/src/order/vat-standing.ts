import { OrderLine } from './order-line';

export interface VatStanding {
  takesOrders(): boolean;
  rated(line: OrderLine): OrderLine;
}
