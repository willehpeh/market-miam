import { OrderId } from '../order';
import { UncollectedOrder } from './uncollected-order';

export abstract class UncollectedOrdersStore {
  abstract add(order: UncollectedOrder): Promise<void>;
  abstract remove(orderId: OrderId): Promise<void>;
  abstract clear(): Promise<void>;
}
