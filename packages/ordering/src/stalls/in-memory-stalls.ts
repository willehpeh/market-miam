import { VendorMarketDay } from '../order';
import { Stall, StallDetails } from './stall';
import { Stalls } from './stalls';

type StallSeed = StallDetails & { vendorId: string; marketId: string };

export class InMemoryStalls implements Stalls {
  private readonly stalls = new Map<string, Stall>();

  open({ vendorId, marketId, ...details }: StallSeed): void {
    this.stalls.set(`${vendorId}/${marketId}`, Stall.from(details));
  }

  async on(day: VendorMarketDay): Promise<Stall> {
    const { vendorId, marketId } = day.value();
    const stall = this.stalls.get(`${vendorId}/${marketId}`);
    if (stall === undefined) {
      throw new Error(`No stall for ${vendorId} at ${marketId}`);
    }
    return stall;
  }
}
