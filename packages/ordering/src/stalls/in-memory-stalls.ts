import { Email } from '@market-miam/common';
import { VendorMarketDay } from '../order';
import { Subdomain } from '../published-storefronts';
import { Stall } from './stall';
import { Stalls } from './stalls';

type StallSeed = { vendorId: string; marketId: string; name: string; market: string; subdomain: string; replyTo?: string };

export class InMemoryStalls implements Stalls {
  private readonly stalls = new Map<string, Stall>();

  open({ vendorId, marketId, name, market, subdomain, replyTo }: StallSeed): void {
    this.stalls.set(`${vendorId}/${marketId}`, new Stall(name, market, new Subdomain(subdomain), replyTo === undefined ? undefined : new Email(replyTo)));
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
