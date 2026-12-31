import { OrderLine } from './order-line';

export type SoldOutSnapshot = { dishId: string; variantId?: string; name: string; variant?: string };

export interface SoldOut {
  isOn(line: OrderLine): boolean;
  namedOn(line: OrderLine): SoldOutSnapshot;
}
