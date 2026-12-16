import { LocalDate } from '@market-miam/common';
import { VendorMarketDay } from '../order';
import { ListedOrder, ListedOrderState } from './listed-order';

export abstract class OrderListViewStore {
  abstract add(day: VendorMarketDay, order: ListedOrder): Promise<void>;
  abstract changeState(orderId: string, state: ListedOrderState): Promise<void>;
  abstract eraseCustomerNamesThrough(date: LocalDate): Promise<void>;
  abstract clear(): Promise<void>;
}
