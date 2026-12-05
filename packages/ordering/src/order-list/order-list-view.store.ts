import { VendorMarketDay } from '../order';
import { ListedOrder } from './listed-order';

export abstract class OrderListViewStore {
  abstract add(day: VendorMarketDay, order: ListedOrder): Promise<void>;
  abstract clear(): Promise<void>;
}
