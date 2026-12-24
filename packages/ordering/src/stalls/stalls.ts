import { VendorMarketDay } from '../order';
import { Stall } from './stall';

export abstract class Stalls {
  abstract on(day: VendorMarketDay): Promise<Stall>;
  abstract findOn(day: VendorMarketDay): Promise<Stall | undefined>;
}
