import { VendorMarketDay } from '../order';
import { ListedOrder } from './listed-order';

export abstract class OrderListViews {
  abstract forMarketDay(day: VendorMarketDay): Promise<ListedOrder[]>;
}
