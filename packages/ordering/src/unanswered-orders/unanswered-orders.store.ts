import { UnansweredOrder } from './unanswered-order';

export abstract class UnansweredOrdersStore {
  abstract add(order: UnansweredOrder): Promise<void>;
  abstract remove(orderId: string): Promise<void>;
  abstract clear(): Promise<void>;
}
