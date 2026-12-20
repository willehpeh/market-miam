import { OrderLine } from './order-line';

export interface VatRegime {
  takesOrders(): boolean;
  rated(line: OrderLine): OrderLine;
}
