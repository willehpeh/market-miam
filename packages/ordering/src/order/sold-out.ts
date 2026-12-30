import { OrderLine } from './order-line';

export type SoldOutSnapshot = { dishId: string; name: string };

export interface SoldOut {
  isOn(line: OrderLine): boolean;
  namedOn(line: OrderLine): SoldOutSnapshot;
}
