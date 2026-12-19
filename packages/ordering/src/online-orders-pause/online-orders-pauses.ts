import { VendorId, VendorScopedEvents } from '@market-miam/shared-kernel';
import { VendorMarketDay } from '../order';
import { OnlineOrdersPause } from './online-orders-pause';

export class OnlineOrdersPauses {
  constructor(private readonly vendorEvents: VendorScopedEvents) {}

  async forDay(day: VendorMarketDay): Promise<OnlineOrdersPause> {
    const pause = new OnlineOrdersPause(day);
    return pause.rehydrate(await this.vendorEvents.load(pause.streamId()));
  }

  save(pause: OnlineOrdersPause, vendorId: VendorId): Promise<void> {
    return this.vendorEvents.save(pause.streamId(), pause, vendorId);
  }
}
