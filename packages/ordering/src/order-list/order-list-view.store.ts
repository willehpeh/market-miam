import { LocalDate } from '@market-miam/common';
import { OrderId, OrderState, VendorMarketDay } from '../order';
import { ListedOrder, ListedOrderTimes } from './listed-order';

export abstract class OrderListViewStore {
  abstract add(day: VendorMarketDay, order: ListedOrder): Promise<void>;
  abstract changeState(orderId: OrderId, state: OrderState, times?: ListedOrderTimes): Promise<void>;
  abstract eraseCustomerNamesThrough(date: LocalDate): Promise<void>;
  abstract clear(): Promise<void>;
}
