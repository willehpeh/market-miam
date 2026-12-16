import { LocalDate } from '@market-miam/common';
import { OrderState, VendorMarketDay } from '../order';
import { ListedOrder } from './listed-order';

export abstract class OrderListViewStore {
  abstract add(day: VendorMarketDay, order: ListedOrder): Promise<void>;
  abstract changeState(orderId: string, state: OrderState): Promise<void>;
  abstract eraseCustomerNamesThrough(date: LocalDate): Promise<void>;
  abstract clear(): Promise<void>;
}
