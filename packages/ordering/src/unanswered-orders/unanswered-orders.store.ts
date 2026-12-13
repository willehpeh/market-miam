import { UnansweredOrder } from './unanswered-order';

export interface UnansweredOrdersStore {
  add(order: UnansweredOrder): Promise<void>;
  remove(orderId: string): Promise<void>;
  clear(): Promise<void>;
}
