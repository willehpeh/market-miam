import { VendorMarketDaySnapshot } from '../order';

export abstract class UncollectedOrders {
  abstract days(): Promise<VendorMarketDaySnapshot[]>;
}
