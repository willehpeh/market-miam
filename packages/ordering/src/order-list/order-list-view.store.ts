import { ListedOrder } from './listed-order';

export abstract class OrderListViewStore {
  abstract add(vendorId: string, marketId: string, date: string, order: ListedOrder): Promise<void>;
  abstract clear(): Promise<void>;
}
