import { VendorMarketDay } from '../order';

export abstract class UncollectedOrders {
  abstract days(): Promise<VendorMarketDay[]>;
}
