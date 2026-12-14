import { UncollectedOrder } from './uncollected-order';

export interface UncollectedOrdersStore {
  add(order: UncollectedOrder): Promise<void>;
  remove(orderId: string): Promise<void>;
  clear(): Promise<void>;
}
