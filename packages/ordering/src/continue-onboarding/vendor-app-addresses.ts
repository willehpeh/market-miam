import { Url } from '@market-miam/common';
import { VendorMarketDay } from '../order';
import { Onboarding } from '../payment-accounts';

export class VendorAppAddresses {
  constructor(private readonly home: string) {}

  onboarding(): Onboarding {
    return { returnAddress: this.pageAt('/dashboard'), refreshAddress: this.pageAt('/dashboard/stripe/suite') };
  }

  liveScreenOn(day: VendorMarketDay): Url {
    const { marketId, date } = day.value();
    return this.pageAt(`/dashboard/market/${marketId}/${date}`);
  }

  private pageAt(path: string): Url {
    const address = new URL(this.home);
    address.pathname = path;
    return new Url(address.toString());
  }
}
